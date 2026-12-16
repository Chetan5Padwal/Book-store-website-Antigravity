import json
import datetime
from typing import List, Optional
from urllib.parse import quote
import requests
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.deps import get_current_delivery_or_admin
from backend.app.database.session import get_db
from backend.app.models.entities import Order, Payment, User
from backend.app.schemas.models import OrderOut
from backend.app.services.payment_service import razorpay_service

router = APIRouter(prefix="/delivery", tags=["Delivery Boy Portal"])


class DeliveryOrderUpdate(BaseModel):
    order_status: Optional[str] = None      # "dispatched" or "delivered"
    payment_status: Optional[str] = None    # "paid"
    collection_mode: Optional[str] = None   # "upi_qr" or "cash"
    upi_utr: Optional[str] = None           # Optional 12-digit UPI UTR / Ref No.
    delivery_note: Optional[str] = None


@router.get("/orders", response_model=List[OrderOut])
def get_delivery_orders(
    status_filter: Optional[str] = Query("active", description="active, delivered, all"),
    current_user: User = Depends(get_current_delivery_or_admin),
    db: Session = Depends(get_db),
):
    """
    Returns Home Delivery orders for the Delivery Boy Portal.
    - Delivery partners see orders assigned to them + unassigned active delivery orders.
    - Admins see all Home Delivery orders.
    """
    query = db.query(Order).filter(Order.fulfilment_type == "delivery")

    if current_user.role == "delivery":
        query = query.filter(
            (Order.delivery_boy_id == current_user.id) | (Order.delivery_boy_id.is_(None))
        )

    if status_filter == "active":
        query = query.filter(Order.order_status.in_(["pending", "confirmed", "processing", "dispatched"]))
    elif status_filter == "delivered":
        query = query.filter(Order.order_status == "delivered")

    return query.order_by(Order.created_at.desc()).all()


@router.get("/orders/{order_id}/upi-qr")
def get_order_upi_qr(
    order_id: str,
    current_user: User = Depends(get_current_delivery_or_admin),
    db: Session = Depends(get_db),
):
    """
    Generates a locked, exact-amount UPI QR PNG strictly on the server:
    1. Primary: Razorpay Dynamic Single-Use Fixed-Amount UPI QR (auto-verifies payment
       in real time on the delivery boy's phone + auto-captures 12-digit UPI UTR).
    2. Fallback: Server-locked Direct Bank UPI QR using settings.STORE_UPI_ID (₹0 fee;
       Store UPI ID is never visible or editable on the delivery boy's phone).
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    # Tier 1: Try Razorpay Dynamic UPI QR Code (real-time auto-verification)
    rzp_image_url = None
    if order.payment_status != "paid" and razorpay_service.is_razorpay_configured():
        if order.upi_qr_id:
            existing_qr = razorpay_service.fetch_qr_code(order.upi_qr_id)
            if existing_qr and existing_qr.get("status") == "active" and existing_qr.get("image_url"):
                rzp_image_url = existing_qr["image_url"]
        if not rzp_image_url:
            created_qr = razorpay_service.create_upi_qr_code(
                order_id=order.id,
                amount=order.total_amount,
                customer_name=order.customer_name,
            )
            if created_qr:
                order.upi_qr_id = created_qr["id"]
                db.commit()
                rzp_image_url = created_qr["image_url"]

    if rzp_image_url:
        try:
            qr_resp = requests.get(rzp_image_url, timeout=10)
            if qr_resp.status_code == 200 and qr_resp.content:
                content_type = qr_resp.headers.get("Content-Type", "image/png").split(";")[0]
                return Response(
                    content=qr_resp.content,
                    media_type=content_type,
                    headers={"Cache-Control": "no-store", "X-QR-Mode": "razorpay_verified"},
                )
        except Exception:
            pass

    # Tier 2: Locked Server-Side Direct Bank UPI QR (STORE_UPI_ID never sent to phone)
    upi_id = (settings.STORE_UPI_ID or "").strip()
    if not upi_id or "@" not in upi_id:
        raise HTTPException(status_code=500, detail="Store UPI ID is not configured on the server.")

    amount_str = f"{float(order.total_amount or 0):.2f}"
    upi_uri = (
        f"upi://pay?pa={quote(upi_id, safe='@')}"
        f"&pn={quote(settings.STORE_NAME or 'Chetan Stationers')}"
        f"&am={amount_str}&cu=INR"
        f"&tn={quote(f'Order {order.id}')}"
    )
    qr_service_url = (
        f"https://api.qrserver.com/v1/create-qr-code/"
        f"?size=280x280&margin=12&data={quote(upi_uri, safe='')}"
    )

    try:
        resp = requests.get(qr_service_url, timeout=10)
        if resp.status_code != 200 or not resp.content:
            raise HTTPException(status_code=502, detail="Could not generate QR code right now.")
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=502, detail="QR generator service temporarily unreachable.")

    return Response(
        content=resp.content,
        media_type="image/png",
        headers={"Cache-Control": "no-store", "X-QR-Mode": "direct_upi"},
    )


@router.get("/orders/{order_id}/upi-qr-status")
def get_order_upi_qr_status(
    order_id: str,
    current_user: User = Depends(get_current_delivery_or_admin),
    db: Session = Depends(get_db),
):
    """
    Polled every 3 seconds while the UPI QR modal is open on the delivery boy's phone.
    - If Razorpay Dynamic QR is active, queries Razorpay for live captured payments,
      auto-updates the order (PAID + UPI QR + DELIVERED + 12-digit UTR), and alerts
      the delivery boy immediately with sound + green verified screen.
    - Also detects instantly if the Shop Admin marked the order Paid from /admin.
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    qr_mode = "razorpay_verified" if order.upi_qr_id else "direct_upi"

    # Already marked paid (via Razorpay webhook or Admin Mark Paid)
    if order.payment_status == "paid":
        verified_by = "razorpay" if (order.razorpay_payment_id or order.upi_qr_id) else "shop"
        return {
            "order_id": order.id,
            "paid": True,
            "qr_mode": qr_mode,
            "verified_by": verified_by,
            "amount": float(order.total_amount or 0),
            "payment_method": order.payment_method,
            "order_status": order.order_status,
            "upi_utr": order.upi_utr,
        }

    # Check Razorpay QR payments live if we have an active Razorpay QR code
    if order.upi_qr_id:
        payments = razorpay_service.fetch_qr_code_payments(order.upi_qr_id)
        for p in payments:
            p_status = (p.get("status") or "").lower()
            if p_status in ("captured", "authorized"):
                rzp_pay_id = p.get("id")
                utr = razorpay_service.extract_upi_utr(p)
                paid_by_vpa = p.get("vpa") or ""

                order.payment_status = "paid"
                order.payment_method = "upi_qr"
                order.order_status = "delivered"
                if rzp_pay_id:
                    order.razorpay_payment_id = rzp_pay_id
                if utr:
                    order.upi_utr = utr
                if current_user.role == "delivery" and not order.delivery_boy_id:
                    order.delivery_boy_id = current_user.id
                    order.delivery_boy_name = current_user.full_name

                existing_pay = (
                    db.query(Payment).filter(Payment.razorpay_payment_id == rzp_pay_id).first()
                    if rzp_pay_id
                    else None
                )
                if not existing_pay:
                    db.add(
                        Payment(
                            order_id=order.id,
                            payment_method="doorstep_upi_qr",
                            razorpay_payment_id=rzp_pay_id,
                            amount=order.total_amount,
                            currency="INR",
                            status="captured",
                            raw_response=json.dumps({
                                "source": "razorpay_qr_auto_verified",
                                "qr_id": order.upi_qr_id,
                                "payment_id": rzp_pay_id,
                                "upi_utr": utr,
                                "vpa": paid_by_vpa,
                                "collected_by": current_user.full_name,
                                "timestamp": datetime.datetime.utcnow().isoformat(),
                            }),
                        )
                    )
                db.commit()
                db.refresh(order)

                return {
                    "order_id": order.id,
                    "paid": True,
                    "qr_mode": "razorpay_verified",
                    "verified_by": "razorpay",
                    "amount": float(order.total_amount or 0),
                    "payment_method": order.payment_method,
                    "order_status": order.order_status,
                    "upi_utr": order.upi_utr,
                    "paid_by_vpa": paid_by_vpa,
                }

    return {
        "order_id": order.id,
        "paid": False,
        "qr_mode": qr_mode,
        "amount": float(order.total_amount or 0),
        "order_status": order.order_status,
    }


@router.post("/orders/{order_id}/update", response_model=OrderOut)
def update_delivery_order(
    order_id: str,
    payload: DeliveryOrderUpdate,
    current_user: User = Depends(get_current_delivery_or_admin),
    db: Session = Depends(get_db),
):
    """
    Allows a Delivery Partner (or Admin) to:
    - Pick up / mark an order Out for Delivery ('dispatched')
    - Collect COD / Doorstep UPI QR payment ('paid')
    - Mark the order as 'delivered'
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    if order.order_status == "cancelled":
        raise HTTPException(status_code=400, detail="Cancelled orders cannot be updated.")

    # Auto-assign to this delivery partner if unassigned
    if current_user.role == "delivery" and not order.delivery_boy_id:
        order.delivery_boy_id = current_user.id
        order.delivery_boy_name = current_user.full_name

    if payload.order_status:
        if payload.order_status not in ("dispatched", "delivered"):
            raise HTTPException(status_code=400, detail="Delivery partners can only set status to 'dispatched' or 'delivered'.")
        order.order_status = payload.order_status

    if payload.payment_status == "paid" and order.payment_status != "paid":
        order.payment_status = "paid"
        is_upi = (payload.collection_mode or "").strip().lower() in ("upi", "upi_qr", "qr")
        order.payment_method = "upi_qr" if is_upi else "cash"
        cleaned_utr = (payload.upi_utr or "").strip() or None
        if cleaned_utr:
            order.upi_utr = cleaned_utr
        # Auto-mark delivered when delivery boy collects payment at doorstep
        if not payload.order_status:
            order.order_status = "delivered"
        mode_label = "doorstep_upi_qr" if is_upi else "cash_on_delivery"
        db.add(
            Payment(
                order_id=order.id,
                payment_method=mode_label,
                amount=order.total_amount,
                currency="INR",
                status="captured",
                raw_response=json.dumps({
                    "collected_by": current_user.full_name,
                    "collected_by_id": current_user.id,
                    "mode": mode_label,
                    "upi_utr": cleaned_utr,
                    "timestamp": datetime.datetime.utcnow().isoformat(),
                }),
            )
        )
    elif payload.upi_utr and payload.upi_utr.strip():
        order.upi_utr = payload.upi_utr.strip()

    if payload.delivery_note and payload.delivery_note.strip():
        existing_notes = (order.order_notes or "").strip()
        note_entry = f"[Delivery - {current_user.full_name}]: {payload.delivery_note.strip()}"
        order.order_notes = f"{existing_notes}\n{note_entry}".strip()

    db.commit()
    db.refresh(order)
    return order
