import io
import os
import json
import datetime
import logging
from collections import defaultdict
from typing import Dict, List, Optional

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session, joinedload

from backend.app.core.config import settings
from backend.app.models.entities import Order
from backend.app.services.payment_service import razorpay_service

logger = logging.getLogger(__name__)

# Indian Standard Time (UTC+05:30) — fixed offset works reliably on Linux & Windows
IST = datetime.timezone(datetime.timedelta(hours=5, minutes=30))

REGISTER_FILENAME = "chetan_stationers_daily_orders.xlsx"


def now_ist() -> datetime.datetime:
    return datetime.datetime.now(IST)


def to_ist(dt: Optional[datetime.datetime]) -> datetime.datetime:
    if dt is None:
        return now_ist()
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.astimezone(IST)


def seconds_until_next_midnight_ist() -> float:
    """Returns seconds remaining until next 00:00:05 IST."""
    current = now_ist()
    next_day = (current + datetime.timedelta(days=1)).replace(
        hour=0, minute=0, second=5, microsecond=0
    )
    return max(5.0, (next_day - current).total_seconds())


def format_payment_mode(method: Optional[str]) -> str:
    m = (method or "").strip().lower()
    mapping = {
        "upi_qr": "UPI QR",
        "doorstep_upi_qr": "UPI QR",
        "upi": "UPI",
        "razorpay_upi": "Online UPI (Razorpay)",
        "razorpay_card": "Online Card (Razorpay)",
        "razorpay_netbanking": "NetBanking (Razorpay)",
        "razorpay_wallet": "Wallet (Razorpay)",
        "razorpay": "Online (Razorpay)",
        "cash": "Cash",
        "cash_on_delivery": "Cash",
        "cod": "COD (Unpaid)",
        "store_pay": "Pay at Shop",
    }
    return mapping.get(m, method or "—")


def is_upi_method(method: Optional[str]) -> bool:
    m = (method or "").strip().lower()
    return "upi" in m


def resolve_order_utr(db: Session, order: Order) -> str:
    """
    Returns the UPI UTR / Reference No. for an order:
    1. Directly from order.upi_utr if already saved.
    2. From Payment.raw_response JSON if present.
    3. For paid Razorpay orders without a cached UTR, fetches acquirer_data.rrn
       from Razorpay API and caches it onto order.upi_utr.
    """
    if order.upi_utr and order.upi_utr.strip():
        return order.upi_utr.strip()

    # Check stored payment raw_response payloads
    for pay in (order.payments or []):
        if pay.raw_response:
            try:
                parsed = json.loads(pay.raw_response)
                utr = razorpay_service.extract_upi_utr(parsed)
                if utr:
                    order.upi_utr = utr
                    return utr
            except Exception:
                pass

    # Backfill from live Razorpay API if available
    if order.razorpay_payment_id and order.payment_status == "paid":
        details = razorpay_service.fetch_payment_details(order.razorpay_payment_id)
        if isinstance(details, dict):
            rzp_method = (details.get("method") or "").strip().lower()
            if rzp_method and order.payment_method == "razorpay":
                order.payment_method = f"razorpay_{rzp_method}"
            utr = razorpay_service.extract_upi_utr(details)
            if utr:
                order.upi_utr = utr
                return utr

    return ""


def _style_sheet_columns(ws, col_widths: Dict[int, int]):
    for col_idx, width in col_widths.items():
        ws.column_dimensions[get_column_letter(col_idx)].width = width


def build_daily_orders_workbook_bytes(
    db: Session,
    target_date_ist: Optional[str] = None,
) -> bytes:
    """
    Builds a professionally formatted Excel (.xlsx) workbook with:
    - Sheet 1: 'Daily Summary' across all IST dates
    - One separate sheet per IST calendar day ('YYYY-MM-DD', rolling over at 00:00 IST)
      showing Customer Name, Mobile No., Products Bought, Order Status, Payment Mode,
      UPI UTR / Ref No., Delivery Boy, and Total Cost.
    """
    orders: List[Order] = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.payments))
        .order_by(Order.created_at.asc())
        .all()
    )

    # Resolve any missing Razorpay UPI UTRs and persist cached backfills cleanly
    utr_map: Dict[str, str] = {}
    dirty = False
    for o in orders:
        prev_utr = o.upi_utr
        prev_method = o.payment_method
        resolved = resolve_order_utr(db, o)
        utr_map[o.id] = resolved
        if o.upi_utr != prev_utr or o.payment_method != prev_method:
            dirty = True
    if dirty:
        try:
            db.commit()
        except Exception:
            db.rollback()

    # Group orders by IST date (00:00 IST cutoff)
    grouped: Dict[str, List[Order]] = defaultdict(list)
    for o in orders:
        day_key = to_ist(o.created_at).strftime("%Y-%m-%d")
        grouped[day_key].append(o)

    today_key = now_ist().strftime("%Y-%m-%d")
    if target_date_ist:
        date_keys = [target_date_ist]
        grouped.setdefault(target_date_ist, [])
    else:
        grouped.setdefault(today_key, [])
        # Newest IST day first
        date_keys = sorted(grouped.keys(), reverse=True)

    wb = Workbook()

    # Shared styles
    navy_fill = PatternFill("solid", fgColor="1E293B")
    subhdr_fill = PatternFill("solid", fgColor="FEF3C7")
    total_fill = PatternFill("solid", fgColor="ECFDF5")
    zebra_fill = PatternFill("solid", fgColor="F8FAFC")
    paid_fill = PatternFill("solid", fgColor="DCFCE7")
    pending_fill = PatternFill("solid", fgColor="FEF9C3")
    cancelled_fill = PatternFill("solid", fgColor="FEE2E2")

    title_font = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
    hdr_font = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
    bold_font = Font(name="Calibri", size=10, bold=True, color="0F172A")
    body_font = Font(name="Calibri", size=10, color="1E293B")
    paid_font = Font(name="Calibri", size=10, bold=True, color="166534")
    pending_font = Font(name="Calibri", size=10, bold=True, color="854D0E")
    cancelled_font = Font(name="Calibri", size=10, bold=True, color="991B1B")

    thin_side = Side(border_style="thin", color="CBD5E1")
    border = Border(left=thin_side, right=thin_side, top=thin_side, bottom=thin_side)

    # ---------------- Sheet 1: Daily Summary (All Days) ----------------
    summary_ws = wb.active
    summary_ws.title = "Daily Summary"
    summary_ws.views.sheetView[0].showGridLines = True

    summary_ws.merge_cells("A1:I1")
    summary_ws["A1"] = (
        f"CHETAN STATIONERS, TALEGAON — DAILY ORDERS SUMMARY REGISTER "
        f"(Updated: {now_ist().strftime('%d %b %Y, %I:%M %p IST')})"
    )
    summary_ws["A1"].font = title_font
    summary_ws["A1"].fill = navy_fill
    summary_ws["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
    summary_ws.row_dimensions[1].height = 28

    sum_headers = [
        "Date (IST)",
        "Total Orders",
        "Delivered",
        "Total Billed (₹)",
        "Paid Collected (₹)",
        "UPI Collected (₹)",
        "Cash Collected (₹)",
        "Other Online (₹)",
        "Pending / Unpaid (₹)",
    ]
    summary_ws.row_dimensions[2].height = 24
    for col_idx, h in enumerate(sum_headers, 1):
        cell = summary_ws.cell(row=2, column=col_idx, value=h)
        cell.font = hdr_font
        cell.fill = PatternFill("solid", fgColor="334155")
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border

    grand = {
        "orders": 0,
        "delivered": 0,
        "billed": 0.0,
        "paid": 0.0,
        "upi": 0.0,
        "cash": 0.0,
        "other_online": 0.0,
        "pending": 0.0,
    }

    sum_row = 3
    for idx, day_key in enumerate(date_keys):
        day_orders = grouped.get(day_key, [])
        active_orders = [o for o in day_orders if o.order_status != "cancelled"]
        delivered_cnt = sum(1 for o in day_orders if o.order_status == "delivered")
        billed_amt = sum(float(o.total_amount or 0) for o in active_orders)
        paid_orders = [o for o in active_orders if o.payment_status == "paid"]
        paid_amt = sum(float(o.total_amount or 0) for o in paid_orders)
        upi_amt = sum(float(o.total_amount or 0) for o in paid_orders if is_upi_method(o.payment_method))
        cash_amt = sum(
            float(o.total_amount or 0)
            for o in paid_orders
            if (o.payment_method or "").lower() in ("cash", "cash_on_delivery", "cod", "store_pay")
        )
        other_online_amt = max(0.0, round(paid_amt - upi_amt - cash_amt, 2))
        pending_amt = max(0.0, round(billed_amt - paid_amt, 2))

        grand["orders"] += len(day_orders)
        grand["delivered"] += delivered_cnt
        grand["billed"] += billed_amt
        grand["paid"] += paid_amt
        grand["upi"] += upi_amt
        grand["cash"] += cash_amt
        grand["other_online"] += other_online_amt
        grand["pending"] += pending_amt

        vals = [
            day_key,
            len(day_orders),
            delivered_cnt,
            round(billed_amt, 2),
            round(paid_amt, 2),
            round(upi_amt, 2),
            round(cash_amt, 2),
            round(other_online_amt, 2),
            round(pending_amt, 2),
        ]
        summary_ws.row_dimensions[sum_row].height = 20
        for col_idx, val in enumerate(vals, 1):
            c = summary_ws.cell(row=sum_row, column=col_idx, value=val)
            c.font = bold_font if col_idx == 1 else body_font
            if idx % 2 == 1:
                c.fill = zebra_fill
            c.border = border
            if col_idx >= 4:
                c.number_format = "₹#,##0.00"
                c.alignment = Alignment(horizontal="right", vertical="center")
            elif col_idx in (2, 3):
                c.alignment = Alignment(horizontal="center", vertical="center")
            else:
                c.alignment = Alignment(horizontal="center", vertical="center")
        sum_row += 1

    # Grand total row
    summary_ws.row_dimensions[sum_row].height = 24
    grand_vals = [
        "GRAND TOTAL",
        grand["orders"],
        grand["delivered"],
        round(grand["billed"], 2),
        round(grand["paid"], 2),
        round(grand["upi"], 2),
        round(grand["cash"], 2),
        round(grand["other_online"], 2),
        round(grand["pending"], 2),
    ]
    for col_idx, val in enumerate(grand_vals, 1):
        c = summary_ws.cell(row=sum_row, column=col_idx, value=val)
        c.font = bold_font
        c.fill = total_fill
        c.border = border
        if col_idx >= 4:
            c.number_format = "₹#,##0.00"
            c.alignment = Alignment(horizontal="right", vertical="center")
        else:
            c.alignment = Alignment(horizontal="center", vertical="center")

    summary_ws.freeze_panes = "A3"
    _style_sheet_columns(
        summary_ws,
        {1: 16, 2: 14, 3: 13, 4: 18, 5: 18, 6: 18, 7: 18, 8: 18, 9: 20},
    )

    # ---------------- Daily Date Sheets (1 sheet per IST day, 00:00 IST cutoff) ----------------
    day_headers = [
        "Sr.",
        "Order ID",
        "Time (IST)",
        "Customer Name",
        "Mobile No.",
        "Fulfilment",
        "Products Bought",
        "Total Qty",
        "Total Cost (₹)",
        "Order Status",
        "Payment Status",
        "Payment Mode",
        "UPI UTR / Ref No.",
        "Delivery Boy",
    ]

    for day_key in date_keys:
        day_orders = grouped.get(day_key, [])
        # Excel sheet name max 31 chars, e.g. "2026-12-15"
        ws = wb.create_sheet(title=day_key[:31])
        ws.views.sheetView[0].showGridLines = True

        try:
            pretty_date = datetime.datetime.strptime(day_key, "%Y-%m-%d").strftime("%d %b %Y")
        except Exception:
            pretty_date = day_key

        ws.merge_cells("A1:N1")
        ws["A1"] = f"CHETAN STATIONERS, TALEGAON — DAILY ORDERS SHEET | {pretty_date} (00:00–23:59 IST)"
        ws["A1"].font = title_font
        ws["A1"].fill = navy_fill
        ws["A1"].alignment = Alignment(horizontal="left", vertical="center", indent=1)
        ws.row_dimensions[1].height = 28

        ws.row_dimensions[2].height = 24
        for col_idx, h in enumerate(day_headers, 1):
            cell = ws.cell(row=2, column=col_idx, value=h)
            cell.font = hdr_font
            cell.fill = PatternFill("solid", fgColor="334155")
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = border

        row_num = 3
        day_total_qty = 0
        day_total_amt = 0.0
        day_paid_amt = 0.0
        day_upi_amt = 0.0
        day_cash_amt = 0.0

        if not day_orders:
            ws.merge_cells("A3:N3")
            ws["A3"] = f"No orders placed yet on {pretty_date} (Sheet auto-created at 00:00 IST)."
            ws["A3"].font = Font(name="Calibri", size=10, italic=True, color="64748B")
            ws["A3"].alignment = Alignment(horizontal="center", vertical="center")
            ws["A3"].fill = subhdr_fill
            ws.row_dimensions[3].height = 24
            row_num = 4
        else:
            for sr, o in enumerate(day_orders, 1):
                ist_dt = to_ist(o.created_at)
                items_list = list(o.items or [])
                products_str = "\n".join(
                    f"{i}. {it.product_title} ×{it.quantity} (₹{float(it.total_price or 0):.0f})"
                    for i, it in enumerate(items_list, 1)
                ) or "—"
                qty_sum = sum(int(it.quantity or 0) for it in items_list)
                utr_val = utr_map.get(o.id) or (o.razorpay_payment_id if is_upi_method(o.payment_method) else "") or "—"

                if o.order_status != "cancelled":
                    day_total_qty += qty_sum
                    day_total_amt += float(o.total_amount or 0)
                    if o.payment_status == "paid":
                        day_paid_amt += float(o.total_amount or 0)
                        if is_upi_method(o.payment_method):
                            day_upi_amt += float(o.total_amount or 0)
                        elif (o.payment_method or "").lower() in ("cash", "cash_on_delivery", "cod", "store_pay"):
                            day_cash_amt += float(o.total_amount or 0)

                row_vals = [
                    sr,
                    o.id,
                    ist_dt.strftime("%I:%M %p"),
                    o.customer_name or "—",
                    o.customer_phone or "—",
                    "Store Pickup" if o.fulfilment_type == "pickup" else "Home Delivery",
                    products_str,
                    qty_sum,
                    round(float(o.total_amount or 0), 2),
                    (o.order_status or "pending").upper(),
                    (o.payment_status or "pending").upper(),
                    format_payment_mode(o.payment_method),
                    utr_val,
                    o.delivery_boy_name or ("Shop Counter" if o.fulfilment_type == "pickup" else "—"),
                ]

                line_count = max(1, len(items_list))
                ws.row_dimensions[row_num].height = max(22, min(120, line_count * 16 + 6))

                for col_idx, val in enumerate(row_vals, 1):
                    c = ws.cell(row=row_num, column=col_idx, value=val)
                    c.font = body_font
                    c.border = border
                    if sr % 2 == 0:
                        c.fill = zebra_fill

                    if col_idx == 7:
                        c.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
                    elif col_idx == 9:
                        c.number_format = "₹#,##0.00"
                        c.font = bold_font
                        c.alignment = Alignment(horizontal="right", vertical="center")
                    elif col_idx in (1, 3, 5, 6, 8, 10, 11, 12, 13):
                        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
                    else:
                        c.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)

                    # Color-code Order Status & Payment Status
                    if col_idx == 10:
                        if o.order_status == "delivered":
                            c.fill = paid_fill
                            c.font = paid_font
                        elif o.order_status == "cancelled":
                            c.fill = cancelled_fill
                            c.font = cancelled_font
                        else:
                            c.fill = pending_fill
                            c.font = pending_font
                    elif col_idx == 11:
                        if o.payment_status == "paid":
                            c.fill = paid_fill
                            c.font = paid_font
                        elif o.payment_status == "failed":
                            c.fill = cancelled_fill
                            c.font = cancelled_font
                        else:
                            c.fill = pending_fill
                            c.font = pending_font
                    elif col_idx == 13 and val != "—":
                        c.font = bold_font

                row_num += 1

        # Daily Summary Footer Row
        ws.row_dimensions[row_num].height = 24
        footer_vals = [
            "",
            f"TOTAL ({len(day_orders)} Orders)",
            "",
            "",
            "",
            "",
            f"Paid: ₹{day_paid_amt:,.2f}  |  UPI: ₹{day_upi_amt:,.2f}  |  Cash: ₹{day_cash_amt:,.2f}",
            day_total_qty,
            round(day_total_amt, 2),
            "",
            "",
            "",
            "",
            "",
        ]
        for col_idx, val in enumerate(footer_vals, 1):
            c = ws.cell(row=row_num, column=col_idx, value=val)
            c.font = bold_font
            c.fill = total_fill
            c.border = border
            if col_idx == 9:
                c.number_format = "₹#,##0.00"
                c.alignment = Alignment(horizontal="right", vertical="center")
            elif col_idx == 8:
                c.alignment = Alignment(horizontal="center", vertical="center")
            else:
                c.alignment = Alignment(horizontal="left", vertical="center")

        ws.freeze_panes = "A3"
        _style_sheet_columns(
            ws,
            {
                1: 6,
                2: 19,
                3: 12,
                4: 22,
                5: 15,
                6: 15,
                7: 44,
                8: 10,
                9: 15,
                10: 14,
                11: 15,
                12: 20,
                13: 22,
                14: 18,
            },
        )

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.getvalue()


def save_daily_orders_register_file(db: Session) -> str:
    """
    Writes the multi-sheet daily orders Excel workbook strictly into PRIVATE_DATA_DIR
    (never inside public UPLOAD_DIR) so customer PII is never exposed over /uploads.
    Also removes any legacy register file from UPLOAD_DIR if present.
    """
    legacy_public_path = os.path.join(settings.UPLOAD_DIR, REGISTER_FILENAME)
    if os.path.exists(legacy_public_path):
        try:
            os.remove(legacy_public_path)
            logger.info(f"Removed legacy public Excel file from {legacy_public_path}")
        except Exception:
            pass

    os.makedirs(settings.PRIVATE_DATA_DIR, exist_ok=True)
    out_path = os.path.join(settings.PRIVATE_DATA_DIR, REGISTER_FILENAME)
    xlsx_bytes = build_daily_orders_workbook_bytes(db)
    with open(out_path, "wb") as f:
        f.write(xlsx_bytes)
    logger.info(f"Updated private daily orders Excel register at {out_path} ({len(xlsx_bytes)} bytes)")
    return out_path
