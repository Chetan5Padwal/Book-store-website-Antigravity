import json
import logging
from fastapi import APIRouter, Depends, HTTPException, Request, Header, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.database.session import get_db
from backend.app.models.entities import Order, Payment
from backend.app.schemas.models import (
    RazorpayOrderCreate, RazorpayOrderResponse, RazorpayVerifyPayment, OrderOut
)
from backend.app.services.payment_service import razorpay_service
from backend.app.services.inventory_service import inventory_service

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payments", tags=["Payment Gateway - Razorpay"])

@router.post("/razorpay-order", response_model=RazorpayOrderResponse)
def create_razorpay_payment_order(
    payload: RazorpayOrderCreate,
    db: Session = Depends(get_db)
):
    """
    Step 1: Backend creates a verified Razorpay order for the customer's cart checkout.
    Secret keys stay safely on the backend.
    """
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    if order.payment_status == "paid":
        raise HTTPException(status_code=400, detail="This order has already been paid for.")

    # Create Razorpay order via Razorpay API
    notes = {
        "order_id": order.id,
        "customer_email": order.customer_email,
        "customer_name": order.customer_name,
        "store": "Chaitanya Stationers, Talegaon"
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
        amount=rzp_order.get("amount", int(order.total_amount * 100)),
        currency="INR",
        key_id=settings.RAZORPAY_KEY_ID,
        order_id=order.id,
        business_name="Chaitanya Stationers, Talegaon",
        customer_name=order.customer_name,
        customer_email=order.customer_email,
        customer_phone=order.customer_phone
    )

@router.post("/verify", response_model=OrderOut)
def verify_payment(
    payload: RazorpayVerifyPayment,
    db: Session = Depends(get_db)
):
    """
    Step 2: Server-side cryptographic signature verification of the Razorpay payment response.
    Never marks order as paid without backend verification.
    """
    order = db.query(Order).filter(Order.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    # Verify signature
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

    # Record Payment entity
    payment_record = Payment(
        order_id=order.id,
        payment_method="razorpay",
        razorpay_order_id=payload.razorpay_order_id,
        razorpay_payment_id=payload.razorpay_payment_id,
        amount=order.total_amount,
        currency="INR",
        status="captured",
        raw_response=json.dumps({
            "order_id": payload.razorpay_order_id,
            "payment_id": payload.razorpay_payment_id,
            "signature": payload.razorpay_signature
        })
    )
    db.add(payment_record)

    # Update Order statuses
    order.payment_status = "paid"
    order.order_status = "confirmed"
    order.razorpay_payment_id = payload.razorpay_payment_id
    order.razorpay_signature = payload.razorpay_signature

    # Deduct inventory stock upon verified payment
    inventory_service.deduct_stock_for_order(db, order)

    db.commit()
    db.refresh(order)
    return order

@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(None),
    db: Session = Depends(get_db)
):
    """
    Step 3: Webhook endpoint for asynchronous payment updates from Razorpay servers.
    Validates webhook signature before updating database.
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
        
        if event == "payment.captured":
            payment_entity = payload.get("payment", {}).get("entity", {})
            rzp_order_id = payment_entity.get("order_id")
            rzp_payment_id = payment_entity.get("id")
            
            if rzp_order_id:
                order = db.query(Order).filter(Order.razorpay_order_id == rzp_order_id).first()
                if order and order.payment_status != "paid":
                    order.payment_status = "paid"
                    order.order_status = "confirmed"
                    order.razorpay_payment_id = rzp_payment_id
                    inventory_service.deduct_stock_for_order(db, order)
                    db.commit()
                    logger.info(f"Order {order.id} marked as paid via webhook.")

        elif event == "payment.failed":
            payment_entity = payload.get("payment", {}).get("entity", {})
            rzp_order_id = payment_entity.get("order_id")
            if rzp_order_id:
                order = db.query(Order).filter(Order.razorpay_order_id == rzp_order_id).first()
                if order:
                    order.payment_status = "failed"
                    db.commit()
                    logger.warning(f"Order {order.id} payment failed via webhook.")

        return {"status": "success", "event_processed": event}
    except Exception as e:
        logger.error(f"Error handling webhook: {e}")
        return {"status": "error", "message": str(e)}
