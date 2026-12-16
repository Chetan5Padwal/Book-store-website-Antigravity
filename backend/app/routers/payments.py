import json
import logging
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Header, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.database.session import get_db
from backend.app.models.entities import Order, Payment
from backend.app.schemas.models import (
    RazorpayOrderCreate, RazorpayOrderResponse, RazorpayVerifyPayment, OrderOut
)
from backend.app.services.payment_service import razorpay_service
from backend.app.services.inventory_service import inventory_service
from backend.app.services.whatsapp_service import whatsapp_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payments", tags=["Payment Gateway - Razorpay"])


@router.get("/config")
def get_payment_config():
    """
    Public non-secret payment capabilities for the frontend checkout page.
    Never exposes secret keys.
    """
    return {
        "payment_mode": razorpay_service.mode,
        "razorpay_configured": razorpay_service.is_razorpay_configured() or razorpay_service.mode == "simulator",
        "cod_enabled": settings.ENABLE_COD,
        "store_pay_enabled": settings.ENABLE_STORE_PAY,
        "free_delivery_threshold": settings.FREE_DELIVERY_THRESHOLD,
        "standard_delivery_charge": settings.STANDARD_DELIVERY_CHARGE,
    }


@router.post("/razorpay-order", response_model=RazorpayOrderResponse)
def create_razorpay_payment_order(
    payload: RazorpayOrderCreate,
    db: Session = Depends(get_db)
):
    """
    Step 1: Backend creates a verified Razorpay order for the customer's cart checkout.
    Secret keys stay safely on the backend and amounts are calculated server-side only.
    """
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    if order.payment_method != "razorpay":
        raise HTTPException(status_code=400, detail="This order is not configured for online Razorpay payment.")

    if order.payment_status == "paid":
        raise HTTPException(status_code=400, detail="This order has already been paid for.")

    notes = {
        "order_id": order.id,
        "customer_email": order.customer_email,
        "customer_name": order.customer_name,
        "store": "Chetan Stationers, Talegaon"
    }

    rzp_order = razorpay_service.create_order(
        amount=order.total_amount,
        receipt=order.id,
        notes=notes
    )

    rzp_order_id = rzp_order.get("id")
    order.razorpay_order_id = rzp_order_id
    db.commit()

    return RazorpayOrderResponse(
        razorpay_order_id=rzp_order_id,
        amount=rzp_order.get("amount", int(round(order.total_amount * 100))),
        currency="INR",
        key_id=razorpay_service.key_id,
        order_id=order.id,
        business_name="Chetan Stationers, Talegaon",
        customer_name=order.customer_name,
        customer_email=order.customer_email,
        customer_phone=order.customer_phone
    )


@router.post("/verify", response_model=OrderOut)
def verify_payment(
    payload: RazorpayVerifyPayment,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """
    Step 2: Server-side cryptographic HMAC-SHA256 signature verification.
    Idempotent and bound strictly to the order's server-created razorpay_order_id.
    """
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    # Idempotency guard: if already paid (e.g., via webhook), do not deduct stock twice
    if order.payment_status == "paid":
        return order

    # Ensure the Razorpay order ID matches the one created by our backend for this order
    if not order.razorpay_order_id or order.razorpay_order_id != payload.razorpay_order_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Razorpay order ID mismatch."
        )

    is_valid = razorpay_service.verify_payment_signature(
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=payload.razorpay_payment_id,
        razorpay_signature=payload.razorpay_signature
    )

    if not is_valid:
        order.payment_status = "failed"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Payment verification failed: invalid signature. Order marked as failed."
        )

    # Fetch live Razorpay payment details to capture exact method (UPI/Card/etc.) & 12-digit UPI UTR (RRN)
    rzp_details = razorpay_service.fetch_payment_details(payload.razorpay_payment_id)
    extracted_utr = razorpay_service.extract_upi_utr(rzp_details)
    rzp_method = (rzp_details.get("method") or "").strip().lower() if isinstance(rzp_details, dict) else ""

    # Record Payment entity
    existing_payment = db.query(Payment).filter(
        Payment.razorpay_payment_id == payload.razorpay_payment_id
    ).first()
    if not existing_payment:
        payment_record = Payment(
            order_id=order.id,
            payment_method=f"razorpay_{rzp_method}" if rzp_method else "razorpay",
            razorpay_order_id=payload.razorpay_order_id,
            razorpay_payment_id=payload.razorpay_payment_id,
            amount=order.total_amount,
            currency="INR",
            status="captured",
            raw_response=json.dumps({
                "order_id": payload.razorpay_order_id,
                "payment_id": payload.razorpay_payment_id,
                "signature": payload.razorpay_signature,
                "method": rzp_method or "razorpay",
                "upi_utr": extracted_utr,
                "acquirer_data": (rzp_details or {}).get("acquirer_data") if isinstance(rzp_details, dict) else None,
            })
        )
        db.add(payment_record)

    # Update Order statuses
    order.payment_status = "paid"
    order.order_status = "confirmed"
    order.razorpay_payment_id = payload.razorpay_payment_id
    order.razorpay_signature = payload.razorpay_signature
    if rzp_method == "upi":
        order.payment_method = "razorpay_upi"
    elif rzp_method in ("card", "netbanking", "wallet"):
        order.payment_method = f"razorpay_{rzp_method}"
    if extracted_utr:
        order.upi_utr = extracted_utr

    # Deduct inventory stock upon verified payment
    inventory_service.deduct_stock_for_order(db, order)

    db.commit()
    db.refresh(order)

    # Send automated WhatsApp confirmation to customer (non-blocking)
    _ = order.items  # eager-load items before request finishes
    background_tasks.add_task(whatsapp_service.send_order_confirmation, order)

    return order


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_razorpay_signature: str = Header(None),
    db: Session = Depends(get_db)
):
    """
    Step 3: Webhook endpoint for asynchronous payment confirmation from Razorpay servers.
    Handles payment.captured, order.paid, and payment.failed reliably even if the
    customer closes their browser before /verify finishes.
    """
    body_bytes = await request.body()
    if not x_razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing webhook signature header.")

    is_valid = razorpay_service.verify_webhook_signature(body_bytes, x_razorpay_signature)
    if not is_valid:
        raise HTTPException(status_code=400, detail="Invalid webhook signature.")

    try:
        data = json.loads(body_bytes.decode("utf-8"))
        event = data.get("event")
        payload = data.get("payload", {})

        if event in ("payment.captured", "order.paid"):
            payment_entity = payload.get("payment", {}).get("entity", {})
            rzp_order_id = payment_entity.get("order_id") or payload.get("order", {}).get("entity", {}).get("id")
            rzp_payment_id = payment_entity.get("id")
            pay_method = payment_entity.get("method", "razorpay")

            if rzp_order_id:
                order = db.query(Order).filter(Order.razorpay_order_id == rzp_order_id).first()
                extracted_utr = razorpay_service.extract_upi_utr(payment_entity)
                if order and order.payment_status != "paid":
                    order.payment_status = "paid"
                    order.order_status = "confirmed"
                    if rzp_payment_id:
                        order.razorpay_payment_id = rzp_payment_id
                    if pay_method and pay_method != "razorpay":
                        order.payment_method = f"razorpay_{pay_method.lower()}"
                    if extracted_utr:
                        order.upi_utr = extracted_utr

                    existing_payment = None
                    if rzp_payment_id:
                        existing_payment = db.query(Payment).filter(
                            Payment.razorpay_payment_id == rzp_payment_id
                        ).first()
                    if not existing_payment:
                        db.add(Payment(
                            order_id=order.id,
                            payment_method=f"razorpay_{pay_method}",
                            razorpay_order_id=rzp_order_id,
                            razorpay_payment_id=rzp_payment_id,
                            amount=order.total_amount,
                            currency="INR",
                            status="captured",
                            raw_response=json.dumps(payment_entity)
                        ))

                    inventory_service.deduct_stock_for_order(db, order)
                    db.commit()
                    db.refresh(order)
                    _ = order.items
                    background_tasks.add_task(whatsapp_service.send_order_confirmation, order)
                    logger.info(f"Order {order.id} marked as paid via Razorpay webhook ({event}).")

        elif event == "qr_code.credited":
            qr_entity = payload.get("qr_code", {}).get("entity", {})
            payment_entity = payload.get("payment", {}).get("entity", {})
            qr_id = qr_entity.get("id")
            notes_order_id = (qr_entity.get("notes") or {}).get("order_id")
            rzp_payment_id = payment_entity.get("id")
            extracted_utr = razorpay_service.extract_upi_utr(payment_entity)

            order = None
            if qr_id:
                order = db.query(Order).filter(Order.upi_qr_id == qr_id).first()
            if not order and notes_order_id:
                order = db.query(Order).filter(Order.id == notes_order_id).first()

            if order and order.payment_status != "paid":
                order.payment_status = "paid"
                order.payment_method = "upi_qr"
                order.order_status = "delivered"
                if rzp_payment_id:
                    order.razorpay_payment_id = rzp_payment_id
                if extracted_utr:
                    order.upi_utr = extracted_utr

                existing_payment = (
                    db.query(Payment).filter(Payment.razorpay_payment_id == rzp_payment_id).first()
                    if rzp_payment_id
                    else None
                )
                if not existing_payment:
                    db.add(Payment(
                        order_id=order.id,
                        payment_method="doorstep_upi_qr",
                        razorpay_payment_id=rzp_payment_id,
                        amount=order.total_amount,
                        currency="INR",
                        status="captured",
                        raw_response=json.dumps(payment_entity)
                    ))
                db.commit()
                logger.info(f"Order {order.id} auto-marked PAID (UPI QR) & DELIVERED via Razorpay qr_code.credited webhook.")

        elif event == "payment.failed":
            payment_entity = payload.get("payment", {}).get("entity", {})
            rzp_order_id = payment_entity.get("order_id")
            if rzp_order_id:
                order = db.query(Order).filter(Order.razorpay_order_id == rzp_order_id).first()
                if order and order.payment_status != "paid":
                    order.payment_status = "failed"
                    db.commit()
                    logger.warning(f"Order {order.id} payment failed via webhook.")

        return {"status": "success", "event_processed": event}
    except Exception as e:
        logger.error(f"Error handling Razorpay webhook: {e}")
        raise HTTPException(status_code=500, detail="Webhook processing error.")
