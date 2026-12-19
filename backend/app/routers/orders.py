import datetime
import random
import string
from typing import List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.deps import get_optional_current_user, get_current_user
from backend.app.database.session import get_db
from backend.app.models.entities import Order, OrderItem, Product, Coupon, User
from backend.app.schemas.models import (
    OrderCreate, OrderOut, CouponApplyRequest, CouponApplyResponse
)
from backend.app.services.inventory_service import inventory_service
from backend.app.services.whatsapp_service import whatsapp_service

router = APIRouter(prefix="/orders", tags=["Orders & Cart"])

def generate_order_id() -> str:
    """
    Generates a readable, unique order ID format: CS-YYYYMMDD-XXXX
    """
    now_str = datetime.datetime.utcnow().strftime("%Y%m%d")
    random_suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"CS-{now_str}-{random_suffix}"

@router.post("/apply-coupon", response_model=CouponApplyResponse)
def apply_coupon(payload: CouponApplyRequest, db: Session = Depends(get_db)):
    code_clean = payload.code.strip().upper()
    subtotal = payload.subtotal

    coupon = db.query(Coupon).filter(
        Coupon.code == code_clean,
        Coupon.is_active == True
    ).first()

    if not coupon:
        return CouponApplyResponse(
            valid=False,
            message=f"Coupon code '{code_clean}' is invalid or expired.",
            discount_amount=0.0,
            final_amount=subtotal
        )

    if coupon.valid_until and coupon.valid_until < datetime.datetime.utcnow():
        return CouponApplyResponse(
            valid=False,
            message="This coupon has expired.",
            discount_amount=0.0,
            final_amount=subtotal
        )

    if subtotal < coupon.min_order_value:
        return CouponApplyResponse(
            valid=False,
            message=f"Minimum order value for this coupon is ₹{coupon.min_order_value:.0f}.",
            discount_amount=0.0,
            final_amount=subtotal
        )

    calculated_discount = (subtotal * coupon.discount_percent) / 100.0
    discount_amount = (
        min(calculated_discount, coupon.max_discount_amount)
        if coupon.max_discount_amount and coupon.max_discount_amount > 0
        else calculated_discount
    )
    final_amount = max(0.0, subtotal - discount_amount)

    return CouponApplyResponse(
        valid=True,
        message=f"Coupon '{coupon.code}' applied! You saved ₹{discount_amount:.2f} ({coupon.discount_percent}% off).",
        discount_amount=round(discount_amount, 2),
        final_amount=round(final_amount, 2),
        code=coupon.code
    )

@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(
    order_in: OrderCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user)
):
    if not order_in.items:
        raise HTTPException(status_code=400, detail="Cannot place an order with an empty cart.")

    payment_method = (order_in.payment_method or "razorpay").strip().lower()
    fulfilment_type = (order_in.fulfilment_type or "delivery").strip().lower()

    if payment_method not in {"razorpay", "cod", "store_pay"}:
        raise HTTPException(status_code=400, detail="Unsupported payment method.")
    if payment_method == "cod":
        if not settings.ENABLE_COD:
            raise HTTPException(status_code=400, detail="Cash on Delivery is currently disabled.")
        if fulfilment_type != "delivery":
            raise HTTPException(status_code=400, detail="Cash on Delivery is only available for home delivery orders.")
    if payment_method == "store_pay":
        if not settings.ENABLE_STORE_PAY:
            raise HTTPException(status_code=400, detail="Pay at Shop is currently disabled.")
        if fulfilment_type != "pickup":
            raise HTTPException(status_code=400, detail="Pay at Shop is only available for store pickup orders.")

    # 1. Verify stock availability and collect products
    items_to_check = [{"product_id": it.product_id, "quantity": it.quantity} for it in order_in.items]
    validated_products = inventory_service.verify_stock_availability(db, items_to_check)

    # 2. Calculate subtotal
    subtotal = 0.0
    order_items_to_create = []

    for product, qty in validated_products:
        unit_price = product.discounted_price if (product.discounted_price and product.discounted_price > 0) else product.price
        line_total = round(unit_price * qty, 2)
        subtotal += line_total

        order_items_to_create.append({
            "product_id": product.id,
            "product_title": product.title,
            "unit_price": unit_price,
            "quantity": qty,
            "total_price": line_total
        })

    subtotal = round(subtotal, 2)

    # 3. Apply coupon discount if provided
    discount_amount = 0.0
    applied_coupon_code = None
    if order_in.coupon_code:
        c_code = order_in.coupon_code.strip().upper()
        coupon = db.query(Coupon).filter(Coupon.code == c_code, Coupon.is_active == True).first()
        if coupon and subtotal >= coupon.min_order_value:
            calc = (subtotal * coupon.discount_percent) / 100.0
            capped = (
                min(calc, coupon.max_discount_amount)
                if coupon.max_discount_amount and coupon.max_discount_amount > 0
                else calc
            )
            discount_amount = round(capped, 2)
            applied_coupon_code = coupon.code

    # 4. Calculate delivery charge
    # Store pickup from Talegaon is always FREE delivery charge
    delivery_charge = 0.0
    if order_in.fulfilment_type.lower() == "delivery":
        if (subtotal - discount_amount) < settings.FREE_DELIVERY_THRESHOLD:
            delivery_charge = settings.STANDARD_DELIVERY_CHARGE

    total_amount = round(max(0.0, subtotal - discount_amount + delivery_charge), 2)

    # 5. Generate Order ID
    order_id = generate_order_id()
    while db.query(Order).filter(Order.id == order_id).first():
        order_id = generate_order_id()

    # 5b. Auto-assign active delivery boy to Home Delivery orders
    assigned_boy_id = None
    assigned_boy_name = None
    if order_in.fulfilment_type.lower() == "delivery":
        default_boy = (
            db.query(User)
            .filter(User.role == "delivery", User.is_active == True)
            .order_by(User.id.desc())
            .first()
        )
        if default_boy:
            assigned_boy_id = default_boy.id
            assigned_boy_name = default_boy.full_name

    # 6. Create Order record
    db_order = Order(
        id=order_id,
        user_id=current_user.id if current_user else None,
        customer_name=order_in.customer_name.strip(),
        customer_email=order_in.customer_email.strip().lower(),
        customer_phone=order_in.customer_phone.strip(),
        fulfilment_type=order_in.fulfilment_type.lower(),
        delivery_address=order_in.delivery_address,
        city=order_in.city or "Talegaon Dabhade",
        state=order_in.state or "Maharashtra",
        pin_code=order_in.pin_code,
        order_notes=order_in.order_notes,
        subtotal=subtotal,
        discount_amount=discount_amount,
        coupon_code=applied_coupon_code,
        delivery_charge=delivery_charge,
        total_amount=total_amount,
        order_status="pending",
        payment_status="pending",
        payment_method=payment_method,
        delivery_boy_id=assigned_boy_id,
        delivery_boy_name=assigned_boy_name,
    )
    db.add(db_order)
    db.flush()

    # 7. Add Order Items
    for oi in order_items_to_create:
        item_obj = OrderItem(
            order_id=order_id,
            product_id=oi["product_id"],
            product_title=oi["product_title"],
            unit_price=oi["unit_price"],
            quantity=oi["quantity"],
            total_price=oi["total_price"]
        )
        db.add(item_obj)

    # For Cash on Delivery (cod) or Pay at Shop on Pickup (store_pay), confirm order and reserve inventory immediately
    if payment_method in ("store_pay", "cod"):
        db_order.order_status = "confirmed"
        inventory_service.deduct_stock_for_order(db, db_order)

    db.commit()
    db.refresh(db_order)

    if payment_method in ("store_pay", "cod"):
        _ = db_order.items
        background_tasks.add_task(whatsapp_service.send_order_confirmation, db_order)

    return db_order

@router.get("/my-orders", response_model=List[OrderOut])
def get_my_orders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(Order).filter(Order.user_id == current_user.id).order_by(Order.created_at.desc()).all()

@router.get("/{order_id}", response_model=OrderOut)
def get_order_by_id(
    order_id: str,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user)
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    
    # Strict privacy/tenant authorization: orders belonging to a registered account
    # must NEVER be readable by unauthenticated callers or other customers.
    if order.user_id is not None:
        if not current_user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required to view this order."
            )
        if current_user.role not in ("admin", "delivery") and order.user_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized to view this order.")

    return order

@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    
    if current_user.role != "admin" and order.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to cancel this order.")

    if order.order_status in ["dispatched", "delivered", "cancelled"]:
        raise HTTPException(
            status_code=400,
            detail=f"Order cannot be cancelled because it is already {order.order_status}."
        )

    # Restore inventory if order was confirmed
    if order.order_status in ["confirmed", "processing"]:
        inventory_service.restore_stock_for_order(db, order, reason="customer_cancellation")

    order.order_status = "cancelled"
    db.commit()
    db.refresh(order)
    return order
