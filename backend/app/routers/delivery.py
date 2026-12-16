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
    Generates a locked, exact-amount normal NPCI UPI QR PNG strictly on the server
    using settings.STORE_UPI_ID (₹0 fee; Store UPI ID is never exposed or editable
    on the delivery boy's phone).
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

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
        headers={"Cache-Control": "no-store"},
    )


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
