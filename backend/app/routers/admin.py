import os
import shutil
import uuid
import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, UploadFile, File, Form, Query, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import func, desc

from backend.app.core.config import settings
from backend.app.core.deps import get_current_admin
from backend.app.core.security import get_password_hash
from backend.app.database.session import get_db
from backend.app.models.entities import (
    User, Product, Category, Order, OrderItem, Payment, InventoryLog, Coupon
)
from backend.app.schemas.models import (
    ProductCreate, ProductUpdate, ProductOut, OrderOut, OrderStatusUpdate,
    AnalyticsSummary, CouponCreate, CouponOut
)
from backend.app.services.inventory_service import inventory_service
from backend.app.services.import_export_service import import_export_service, slugify
from backend.app.services.whatsapp_service import whatsapp_service
from backend.app.services.daily_orders_excel_service import (
    build_daily_orders_workbook_bytes,
    now_ist,
    save_daily_orders_register_file,
)

router = APIRouter(prefix="/admin", tags=["Admin Dashboard"])

# ---------------- Analytics & Overview ----------------
@router.get("/analytics", response_model=AnalyticsSummary)
def get_admin_analytics(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    # Total revenue from paid orders
    total_sales = db.query(func.coalesce(func.sum(Order.total_amount), 0.0)).filter(
        Order.payment_status == "paid"
    ).scalar()

    total_orders = db.query(Order).count()
    pending_orders = db.query(Order).filter(Order.order_status == "pending").count()

    # Current month revenue
    now = datetime.datetime.utcnow()
    month_start = datetime.datetime(now.year, now.month, 1)
    monthly_rev = db.query(func.coalesce(func.sum(Order.total_amount), 0.0)).filter(
        Order.payment_status == "paid",
        Order.created_at >= month_start
    ).scalar()

    low_stock_count = db.query(Product).filter(
        Product.is_active == True,
        Product.stock_quantity <= Product.low_stock_threshold
    ).count()

    customers_count = db.query(User).filter(User.role == "customer").count()
    products_count = db.query(Product).filter(Product.is_active == True).count()

    # Low stock items list
    low_stock_items = db.query(Product).filter(
        Product.is_active == True,
        Product.stock_quantity <= Product.low_stock_threshold
    ).order_by(Product.stock_quantity.asc()).limit(8).all()

    # Bestselling products
    bestsellers = db.query(Product).filter(
        Product.is_active == True
    ).order_by(Product.is_bestseller.desc(), Product.stock_quantity.desc()).limit(8).all()

    # Recent orders
    recent_orders = db.query(Order).order_by(Order.created_at.desc()).limit(10).all()

    return AnalyticsSummary(
        total_sales_amount=round(float(total_sales), 2),
        total_orders_count=total_orders,
        monthly_revenue=round(float(monthly_rev), 2),
        pending_orders_count=pending_orders,
        low_stock_products_count=low_stock_count,
        total_customers_count=customers_count,
        total_products_count=products_count,
        bestselling_products=[ProductOut.model_validate(p) for p in bestsellers],
        low_stock_items=[ProductOut.model_validate(p) for p in low_stock_items],
        recent_orders=[OrderOut.model_validate(o) for o in recent_orders]
    )

# ---------------- Product Management ----------------
@router.get("/products", response_model=List[ProductOut])
def get_all_admin_products(
    search: Optional[str] = None,
    product_type: Optional[str] = None,
    category_id: Optional[int] = None,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    query = db.query(Product)
    if search:
        s = f"%{search}%"
        query = query.filter(
            (Product.title.ilike(s)) | (Product.author.ilike(s)) | (Product.isbn.ilike(s))
        )
    if product_type and product_type != "all":
        query = query.filter(Product.product_type == product_type)
    if category_id:
        query = query.filter(Product.category_id == category_id)

    return query.order_by(Product.id.desc()).all()

@router.post("/products", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(
    product_in: ProductCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    base_slug = slugify(product_in.title)
    unique_slug = base_slug
    counter = 1
    while db.query(Product).filter(Product.slug == unique_slug).first():
        unique_slug = f"{base_slug}-{counter}"
        counter += 1

    new_prod = Product(
        title=product_in.title,
        slug=unique_slug,
        product_type=product_in.product_type,
        category_id=product_in.category_id,
        author=product_in.author,
        publisher=product_in.publisher,
        isbn=product_in.isbn,
        educational_class=product_in.educational_class,
        subject=product_in.subject,
        language=product_in.language,
        price=product_in.price,
        discounted_price=product_in.discounted_price,
        stock_quantity=product_in.stock_quantity,
        low_stock_threshold=product_in.low_stock_threshold,
        sku=product_in.sku,
        description=product_in.description,
        image_url=product_in.image_url,
        is_featured=product_in.is_featured,
        is_bestseller=product_in.is_bestseller,
        is_active=product_in.is_active
    )
    db.add(new_prod)
    db.flush()

    if product_in.stock_quantity > 0:
        log = InventoryLog(
            product_id=new_prod.id,
            change_amount=product_in.stock_quantity,
            previous_stock=0,
            new_stock=product_in.stock_quantity,
            reason="admin_creation"
        )
        db.add(log)

    db.commit()
    db.refresh(new_prod)
    return new_prod

@router.put("/products/{product_id}", response_model=ProductOut)
def update_product(
    product_id: int,
    product_in: ProductUpdate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")

    update_data = product_in.model_dump(exclude_unset=True)
    
    # Check if stock changed
    if "stock_quantity" in update_data and update_data["stock_quantity"] is not None:
        new_st = update_data["stock_quantity"]
        prev_st = prod.stock_quantity
        if new_st != prev_st:
            log = InventoryLog(
                product_id=prod.id,
                change_amount=new_st - prev_st,
                previous_stock=prev_st,
                new_stock=new_st,
                reason="admin_stock_adjustment"
            )
            db.add(log)

    for field, val in update_data.items():
        setattr(prod, field, val)

    db.commit()
    db.refresh(prod)
    return prod

@router.delete("/products/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(
    product_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")
    
    # Soft deactivate so historical orders remain valid
    prod.is_active = False
    db.commit()
    return None

# ---------------- Inventory Management ----------------
@router.get("/inventory/low-stock", response_model=List[ProductOut])
def get_low_stock_alerts(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return inventory_service.get_low_stock_products(db)

@router.post("/inventory/update-stock")
def update_inventory_stock(
    product_id: int = Form(...),
    quantity_to_add: int = Form(...),
    reason: str = Form("restock_delivery"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    prod = db.query(Product).filter(Product.id == product_id).first()
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found.")

    prev = prod.stock_quantity
    new_qty = max(0, prev + quantity_to_add)
    prod.stock_quantity = new_qty

    log = InventoryLog(
        product_id=prod.id,
        change_amount=quantity_to_add,
        previous_stock=prev,
        new_stock=new_qty,
        reason=reason
    )
    db.add(log)
    db.commit()
    return {"success": True, "product_id": prod.id, "previous_stock": prev, "new_stock": new_qty}

# ---------------- Order Management ----------------
@router.get("/orders", response_model=List[OrderOut])
def get_all_orders(
    status_filter: Optional[str] = Query(None, description="pending, confirmed, dispatched, delivered, cancelled"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    # Ensure any unassigned Home Delivery orders automatically get the active delivery boy
    default_boy = (
        db.query(User)
        .filter(User.role == "delivery", User.is_active == True)
        .order_by(User.id.desc())
        .first()
    )
    if default_boy:
        unassigned = (
            db.query(Order)
            .filter(Order.fulfilment_type == "delivery", Order.delivery_boy_id.is_(None))
            .all()
        )
        if unassigned:
            for ord_obj in unassigned:
                ord_obj.delivery_boy_id = default_boy.id
                ord_obj.delivery_boy_name = default_boy.full_name
            db.commit()

    query = db.query(Order)
    if status_filter and status_filter != "all":
        query = query.filter(Order.order_status == status_filter)
    return query.order_by(Order.created_at.desc()).all()

@router.put("/orders/{order_id}/status", response_model=OrderOut)
def update_order_status(
    order_id: str,
    update_data: OrderStatusUpdate,
    background_tasks: BackgroundTasks,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    prev_status = order.order_status
    if update_data.order_status:
        new_status = update_data.order_status
        order.order_status = new_status
        
        # If moving to cancelled from confirmed, restore stock
        if new_status == "cancelled" and prev_status in ["confirmed", "processing"]:
            inventory_service.restore_stock_for_order(db, order, reason="admin_order_cancellation")
        # If moving from pending to confirmed without razorpay (e.g. manual payment verified by shopkeeper)
        elif new_status == "confirmed" and prev_status == "pending" and order.payment_status != "paid":
            inventory_service.deduct_stock_for_order(db, order)

    if update_data.payment_status:
        order.payment_status = update_data.payment_status

    if update_data.payment_method:
        order.payment_method = update_data.payment_method.strip().lower()

    if update_data.upi_utr is not None:
        cleaned_utr = update_data.upi_utr.strip()
        order.upi_utr = cleaned_utr or None

    if update_data.delivery_boy_id is not None:
        if update_data.delivery_boy_id == 0:
            order.delivery_boy_id = None
            order.delivery_boy_name = None
        else:
            dboy = db.query(User).filter(
                User.id == update_data.delivery_boy_id,
                User.role.in_(["delivery", "admin"])
            ).first()
            if not dboy:
                raise HTTPException(status_code=404, detail="Delivery partner not found.")
            order.delivery_boy_id = dboy.id
            order.delivery_boy_name = dboy.full_name

    db.commit()
    db.refresh(order)

    if update_data.order_status == "delivered" and background_tasks is not None and whatsapp_service.is_configured():
        background_tasks.add_task(whatsapp_service.send_order_confirmation, order)

    return order

@router.delete("/orders/{order_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_order(
    order_id: str,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Permanently deletes an order (intended for cleaning up test orders).
    Restores inventory automatically if stock was previously deducted and not already restored.
    """
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")

    if order.order_status in ["confirmed", "processing", "dispatched", "delivered"]:
        inventory_service.restore_stock_for_order(db, order, reason="admin_order_deleted")

    db.query(Payment).filter(Payment.order_id == order_id).delete(synchronize_session=False)
    db.query(OrderItem).filter(OrderItem.order_id == order_id).delete(synchronize_session=False)
    db.delete(order)
    db.commit()
    return None

class BulkOrderDeleteRequest(BaseModel):
    order_ids: List[str]

@router.post("/orders/bulk-delete")
def bulk_delete_orders(
    payload: BulkOrderDeleteRequest,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Permanently deletes multiple orders at once and restores inventory where applicable.
    """
    if not payload.order_ids:
        raise HTTPException(status_code=400, detail="No order IDs provided.")

    orders_to_delete = db.query(Order).filter(Order.id.in_(payload.order_ids)).all()
    deleted_ids = []
    for order in orders_to_delete:
        if order.order_status in ["confirmed", "processing", "dispatched", "delivered"]:
            inventory_service.restore_stock_for_order(db, order, reason="admin_bulk_order_deleted")
        db.query(Payment).filter(Payment.order_id == order.id).delete(synchronize_session=False)
        db.query(OrderItem).filter(OrderItem.order_id == order.id).delete(synchronize_session=False)
        deleted_ids.append(order.id)
        db.delete(order)

    db.commit()
    return {"deleted_count": len(deleted_ids), "deleted_ids": deleted_ids}


@router.get("/orders/export-daily-excel")
def export_daily_orders_excel(
    date: Optional[str] = Query(None, description="Optional IST date YYYY-MM-DD; omit for all days (1 sheet per IST day)"),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """
    Exports an Excel (.xlsx) spreadsheet with a separate sheet for each IST day
    (auto-rolling over at 00:00 IST), containing Customer Name, Mobile No.,
    Products Bought, Order Status, Payment Mode, UPI UTR / Ref No., and Totals.
    """
    xlsx_bytes = build_daily_orders_workbook_bytes(db, target_date_ist=date)
    if not date:
        try:
            save_daily_orders_register_file(db)
        except Exception:
            pass

    stamp = date or now_ist().strftime("%Y-%m-%d")
    filename = f"chetan_stationers_daily_orders_{stamp}.xlsx"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------------- Delivery Staff Management ----------------
class DeliveryBoyCreate(BaseModel):
    full_name: str
    email: str
    phone_number: str
    password: str


@router.get("/delivery-boys")
def list_delivery_boys(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    boys = db.query(User).filter(User.role == "delivery", User.is_active == True).order_by(User.id.desc()).all()
    return [
        {
            "id": b.id,
            "full_name": b.full_name,
            "email": b.email,
            "phone_number": b.phone_number,
            "role": b.role,
            "is_active": b.is_active,
            "created_at": b.created_at,
        }
        for b in boys
    ]


@router.post("/delivery-boys", status_code=status.HTTP_201_CREATED)
def create_delivery_boy(
    payload: DeliveryBoyCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    email_clean = payload.email.strip().lower()
    if len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters.")
    existing = db.query(User).filter(User.email == email_clean).first()
    if existing:
        if existing.role == "admin":
            raise HTTPException(status_code=400, detail="Cannot overwrite an administrator account.")
        existing.full_name = payload.full_name.strip()
        existing.phone_number = payload.phone_number.strip()
        existing.hashed_password = get_password_hash(payload.password)
        existing.role = "delivery"
        existing.is_active = True
        db.flush()
        # Automatically assign to all unassigned & active Home Delivery orders
        db.query(Order).filter(
            Order.fulfilment_type == "delivery",
            (Order.delivery_boy_id.is_(None)) | (Order.order_status.in_(["pending", "confirmed", "processing", "dispatched"]))
        ).update(
            {Order.delivery_boy_id: existing.id, Order.delivery_boy_name: existing.full_name},
            synchronize_session=False,
        )
        db.commit()
        db.refresh(existing)
        return {
            "id": existing.id,
            "full_name": existing.full_name,
            "email": existing.email,
            "phone_number": existing.phone_number,
            "role": existing.role,
        }

    new_boy = User(
        full_name=payload.full_name.strip(),
        email=email_clean,
        phone_number=payload.phone_number.strip(),
        hashed_password=get_password_hash(payload.password),
        role="delivery",
        is_active=True,
    )
    db.add(new_boy)
    db.flush()
    # Automatically assign to all unassigned & active Home Delivery orders
    db.query(Order).filter(
        Order.fulfilment_type == "delivery",
        (Order.delivery_boy_id.is_(None)) | (Order.order_status.in_(["pending", "confirmed", "processing", "dispatched"]))
    ).update(
        {Order.delivery_boy_id: new_boy.id, Order.delivery_boy_name: new_boy.full_name},
        synchronize_session=False,
    )
    db.commit()
    db.refresh(new_boy)
    return {
        "id": new_boy.id,
        "full_name": new_boy.full_name,
        "email": new_boy.email,
        "phone_number": new_boy.phone_number,
        "role": new_boy.role,
    }


@router.delete("/delivery-boys/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_delivery_boy(
    user_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    boy = db.query(User).filter(User.id == user_id, User.role == "delivery").first()
    if not boy:
        raise HTTPException(status_code=404, detail="Delivery partner not found.")
    boy.is_active = False
    db.commit()
    return None

# ---------------- Image & File Uploads ----------------
MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB hard limit

@router.post("/upload-image")
async def upload_product_image(
    file: UploadFile = File(...),
    admin: User = Depends(get_current_admin)
):
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1].lower()
    # Restrict strictly to safe raster image formats (disallows .svg to prevent stored XSS)
    if ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(
            status_code=400,
            detail="Only raster image files (.jpg, .jpeg, .png, .webp) are allowed."
        )

    contents = await file.read(MAX_IMAGE_UPLOAD_BYTES + 1)
    if not contents:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(contents) > MAX_IMAGE_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds maximum allowed size of 5 MB.")

    filename = f"prod_{uuid.uuid4().hex[:12]}{ext}"
    dest_path = os.path.join(settings.UPLOAD_DIR, filename)

    with open(dest_path, "wb") as buffer:
        buffer.write(contents)

    return {
        "success": True,
        "image_url": f"/uploads/{filename}",
        "filename": filename
    }

# ---------------- Excel / CSV Bulk Inventory Import ----------------
@router.post("/import-inventory")
async def bulk_import_inventory(
    file: UploadFile = File(...),
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Allows shop owner to upload a CSV or Excel spreadsheet containing hundreds
    or thousands of books and stationery products.
    """
    contents = await file.read()
    try:
        report = import_export_service.process_bulk_file(
            db=db,
            file_contents=contents,
            filename=file.filename.lower()
        )
        return report
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@router.get("/sample-csv")
def download_sample_csv(admin: User = Depends(get_current_admin)):
    csv_text = import_export_service.get_sample_csv_content()
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=chetan_stationers_inventory_template.csv"}
    )

# ---------------- Coupons Management ----------------
@router.get("/coupons", response_model=List[CouponOut])
def get_admin_coupons(
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    return db.query(Coupon).all()

@router.post("/coupons", response_model=CouponOut, status_code=status.HTTP_201_CREATED)
def create_coupon(
    coupon_in: CouponCreate,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    c_code = coupon_in.code.strip().upper()
    existing = db.query(Coupon).filter(Coupon.code == c_code).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Coupon with code '{c_code}' already exists.")

    new_coupon = Coupon(
        code=c_code,
        discount_percent=coupon_in.discount_percent,
        min_order_value=coupon_in.min_order_value,
        max_discount_amount=coupon_in.max_discount_amount,
        is_active=coupon_in.is_active,
        valid_until=coupon_in.valid_until
    )
    db.add(new_coupon)
    db.commit()
    db.refresh(new_coupon)
    return new_coupon


@router.delete("/coupons/{coupon_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_coupon(
    coupon_id: int,
    admin: User = Depends(get_current_admin),
    db: Session = Depends(get_db)
):
    """
    Permanently deletes a discount coupon from the store.
    """
    coupon = db.query(Coupon).filter(Coupon.id == coupon_id).first()
    if not coupon:
        raise HTTPException(status_code=404, detail="Coupon not found.")
    db.delete(coupon)
    db.commit()
    return None
