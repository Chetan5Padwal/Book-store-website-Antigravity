import logging
from typing import List, Tuple, Dict, Any
from sqlalchemy.orm import Session
from fastapi import HTTPException, status
from backend.app.models.entities import Product, InventoryLog, Order

logger = logging.getLogger(__name__)

class InventoryService:
    @staticmethod
    def verify_stock_availability(db: Session, items_input: List[Dict[str, Any]]) -> List[Tuple[Product, int]]:
        """
        Validates that all requested products exist, are active, and have sufficient stock.
        Returns list of (Product, requested_quantity).
        """
        validated_items = []
        for item in items_input:
            product_id = item["product_id"]
            qty = item["quantity"]
            if qty <= 0:
                raise HTTPException(status_code=400, detail="Quantity must be greater than zero.")
            
            product = db.query(Product).filter(Product.id == product_id, Product.is_active == True).first()
            if not product:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product with ID {product_id} was not found or is inactive."
                )
            if product.stock_quantity < qty:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Insufficient stock for '{product.title}'. Requested: {qty}, Available: {product.stock_quantity}."
                )
            validated_items.append((product, qty))
        return validated_items

    @staticmethod
    def deduct_stock_for_order(db: Session, order: Order):
        """
        Deducts inventory stock when an order is confirmed/paid, and writes inventory audit logs.
        """
        for item in order.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if product:
                prev_stock = product.stock_quantity
                new_stock = max(0, prev_stock - item.quantity)
                product.stock_quantity = new_stock
                
                log = InventoryLog(
                    product_id=product.id,
                    change_amount=-item.quantity,
                    previous_stock=prev_stock,
                    new_stock=new_stock,
                    reason="order_placed",
                    reference_id=order.id
                )
                db.add(log)
        db.commit()

    @staticmethod
    def restore_stock_for_order(db: Session, order: Order, reason: str = "order_cancelled"):
        """
        Restores inventory stock if an order is cancelled or refunded.
        """
        for item in order.items:
            product = db.query(Product).filter(Product.id == item.product_id).first()
            if product:
                prev_stock = product.stock_quantity
                new_stock = prev_stock + item.quantity
                product.stock_quantity = new_stock
                
                log = InventoryLog(
                    product_id=product.id,
                    change_amount=item.quantity,
                    previous_stock=prev_stock,
                    new_stock=new_stock,
                    reason=reason,
                    reference_id=order.id
                )
                db.add(log)
        db.commit()

    @staticmethod
    def get_low_stock_products(db: Session, limit: int = 50) -> List[Product]:
        """
        Retrieves products where stock_quantity <= low_stock_threshold.
        """
        return db.query(Product).filter(
            Product.is_active == True,
            Product.stock_quantity <= Product.low_stock_threshold
        ).order_by(Product.stock_quantity.asc()).limit(limit).all()

inventory_service = InventoryService()
