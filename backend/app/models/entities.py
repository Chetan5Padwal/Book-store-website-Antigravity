import datetime
from sqlalchemy import (
    Column, Integer, String, Float, Boolean, Text, DateTime, ForeignKey, Enum as SQLEnum
)
from sqlalchemy.orm import relationship
from backend.app.database.session import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone_number = Column(String(20), index=True, nullable=True)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="customer")  # "customer" or "admin"
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    orders = relationship("Order", back_populates="user", cascade="all, delete-orphan")
    addresses = relationship("Address", back_populates="user", cascade="all, delete-orphan")
    reviews = relationship("Review", back_populates="user", cascade="all, delete-orphan")


class Address(Base):
    __tablename__ = "addresses"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    recipient_name = Column(String(255), nullable=False)
    phone_number = Column(String(20), nullable=False)
    address_line1 = Column(String(255), nullable=False)
    address_line2 = Column(String(255), nullable=True)
    landmark = Column(String(255), nullable=True)
    city = Column(String(100), default="Talegaon Dabhade")
    state = Column(String(100), default="Maharashtra")
    pin_code = Column(String(20), nullable=False)
    is_default = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="addresses")


class Category(Base):
    __tablename__ = "categories"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, index=True, nullable=False)
    slug = Column(String(120), unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    category_type = Column(String(50), default="books")  # "books", "stationery", "educational", "office"
    display_order = Column(Integer, default=0)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    products = relationship("Product", back_populates="category")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(300), index=True, nullable=False)
    slug = Column(String(350), unique=True, index=True, nullable=False)
    product_type = Column(String(50), default="book")  # "book" or "stationery"
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=True)
    
    # Book-specific metadata
    author = Column(String(255), index=True, nullable=True)
    publisher = Column(String(255), index=True, nullable=True)
    isbn = Column(String(50), index=True, nullable=True)
    educational_class = Column(String(100), index=True, nullable=True)  # e.g., "Class 10", "Class 12", "General"
    subject = Column(String(100), index=True, nullable=True)  # e.g., "Mathematics", "Science"
    language = Column(String(50), default="English")  # "English", "Marathi", "Hindi"
    
    # Pricing & Stock
    price = Column(Float, nullable=False)  # MRP
    discounted_price = Column(Float, nullable=True)  # Selling price
    stock_quantity = Column(Integer, default=0, nullable=False)
    low_stock_threshold = Column(Integer, default=5)
    
    # Details & Media
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    sku = Column(String(100), unique=True, index=True, nullable=True)
    
    # Flags
    is_featured = Column(Boolean, default=False)
    is_bestseller = Column(Boolean, default=False)
    is_active = Column(Boolean, default=True)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    category = relationship("Category", back_populates="products")
    order_items = relationship("OrderItem", back_populates="product")
    reviews = relationship("Review", back_populates="product", cascade="all, delete-orphan")
    inventory_logs = relationship("InventoryLog", back_populates="product", cascade="all, delete-orphan")


class InventoryLog(Base):
    __tablename__ = "inventory_logs"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    change_amount = Column(Integer, nullable=False)  # e.g. -2 for sale, +50 for restock
    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)
    reason = Column(String(255), nullable=False)  # "order_placed", "restock", "manual_adjustment", "bulk_import"
    reference_id = Column(String(100), nullable=True)  # e.g. Order ID
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="inventory_logs")


class Order(Base):
    __tablename__ = "orders"

    id = Column(String(100), primary_key=True, index=True)  # Human-readable ID: CS-202611-XXXX
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Customer Details
    customer_name = Column(String(255), nullable=False)
    customer_email = Column(String(255), nullable=False)
    customer_phone = Column(String(20), nullable=False)
    
    # Fulfilment: "delivery" (Home Delivery) or "pickup" (Store Pickup at Talegaon)
    fulfilment_type = Column(String(50), default="delivery")
    
    # Delivery Address
    delivery_address = Column(Text, nullable=True)
    city = Column(String(100), default="Talegaon Dabhade")
    state = Column(String(100), default="Maharashtra")
    pin_code = Column(String(20), nullable=True)
    order_notes = Column(Text, nullable=True)
    
    # Financials
    subtotal = Column(Float, nullable=False)
    discount_amount = Column(Float, default=0.0)
    coupon_code = Column(String(50), nullable=True)
    delivery_charge = Column(Float, default=0.0)
    total_amount = Column(Float, nullable=False)
    
    # Statuses
    order_status = Column(String(50), default="pending")  
    # Values: "pending", "confirmed", "processing", "dispatched", "ready_for_pickup", "delivered", "cancelled"
    
    payment_status = Column(String(50), default="pending")
    # Values: "pending", "paid", "failed", "refunded"
    
    payment_method = Column(String(50), default="razorpay")  # "razorpay" or "cod" / "store_pay"
    
    # Razorpay Details
    razorpay_order_id = Column(String(100), index=True, nullable=True)
    razorpay_payment_id = Column(String(100), index=True, nullable=True)
    razorpay_signature = Column(String(255), nullable=True)
    upi_utr = Column(String(100), index=True, nullable=True)
    upi_qr_id = Column(String(100), index=True, nullable=True)

    # Assigned Delivery Staff (optional)
    delivery_boy_id = Column(Integer, nullable=True, index=True)
    delivery_boy_name = Column(String(255), nullable=True)
    
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="orders")
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")
    payments = relationship("Payment", back_populates="order", cascade="all, delete-orphan")


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(String(100), ForeignKey("orders.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=True)
    product_title = Column(String(300), nullable=False)
    unit_price = Column(Float, nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    total_price = Column(Float, nullable=False)

    order = relationship("Order", back_populates="items")
    product = relationship("Product", back_populates="order_items")


class Payment(Base):
    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(String(100), ForeignKey("orders.id"), nullable=False)
    payment_method = Column(String(50), default="UPI")  # UPI, CARD, NETBANKING, WALLET
    razorpay_order_id = Column(String(100), index=True, nullable=True)
    razorpay_payment_id = Column(String(100), index=True, nullable=True)
    amount = Column(Float, nullable=False)
    currency = Column(String(10), default="INR")
    status = Column(String(50), default="pending")  # pending, captured, failed, refunded
    raw_response = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    order = relationship("Order", back_populates="payments")


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    customer_name = Column(String(255), nullable=False)
    rating = Column(Integer, nullable=False)  # 1 to 5
    comment = Column(Text, nullable=False)
    is_approved = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    product = relationship("Product", back_populates="reviews")
    user = relationship("User", back_populates="reviews")


class Coupon(Base):
    __tablename__ = "coupons"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, index=True, nullable=False)
    discount_percent = Column(Float, nullable=False)  # e.g., 10.0 for 10%
    min_order_value = Column(Float, default=0.0)
    max_discount_amount = Column(Float, default=500.0)
    is_active = Column(Boolean, default=True)
    valid_until = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ContactInquiry(Base):
    __tablename__ = "contact_inquiries"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=False)
    phone = Column(String(20), nullable=True)
    subject = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(String(50), default="new")  # "new", "replied", "closed"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
