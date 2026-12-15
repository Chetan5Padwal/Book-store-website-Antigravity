import datetime
from typing import List, Optional, Any
from pydantic import BaseModel, Field

# ----------------- Auth & User Schemas -----------------
class UserBase(BaseModel):
    email: str
    full_name: str
    phone_number: Optional[str] = None

class UserCreate(UserBase):
    password: str = Field(..., min_length=6)
    role: Optional[str] = "customer"

class UserLogin(BaseModel):
    email: str
    password: str

class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone_number: Optional[str] = None

class UserOut(UserBase):
    id: int
    role: str
    is_active: bool
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut

class TokenPayload(BaseModel):
    sub: Optional[str] = None
    role: Optional[str] = None

# ----------------- Address Schemas -----------------
class AddressBase(BaseModel):
    recipient_name: str
    phone_number: str
    address_line1: str
    address_line2: Optional[str] = None
    landmark: Optional[str] = None
    city: str = "Talegaon Dabhade"
    state: str = "Maharashtra"
    pin_code: str
    is_default: bool = False

class AddressCreate(AddressBase):
    pass

class AddressOut(AddressBase):
    id: int
    user_id: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# ----------------- Category Schemas -----------------
class CategoryBase(BaseModel):
    name: str
    category_type: str = "books"  # books, stationery, educational, office
    description: Optional[str] = None
    display_order: int = 0
    is_active: bool = True

class CategoryCreate(CategoryBase):
    pass

class CategoryOut(CategoryBase):
    id: int
    slug: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# ----------------- Review Schemas -----------------
class ReviewCreate(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: str
    customer_name: Optional[str] = None

class ReviewOut(BaseModel):
    id: int
    product_id: int
    customer_name: str
    rating: int
    comment: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# ----------------- Product Schemas -----------------
class ProductBase(BaseModel):
    title: str
    product_type: str = "book"  # book or stationery
    category_id: Optional[int] = None
    
    # Book attributes
    author: Optional[str] = None
    publisher: Optional[str] = None
    isbn: Optional[str] = None
    educational_class: Optional[str] = None  # Class 10, Class 12, etc.
    subject: Optional[str] = None
    language: Optional[str] = "English"
    
    # Pricing & Inventory
    price: float = Field(..., gt=0)
    discounted_price: Optional[float] = None
    stock_quantity: int = Field(0, ge=0)
    low_stock_threshold: int = 5
    sku: Optional[str] = None
    
    # Details
    description: Optional[str] = None
    image_url: Optional[str] = None
    
    is_featured: bool = False
    is_bestseller: bool = False
    is_active: bool = True

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    title: Optional[str] = None
    product_type: Optional[str] = None
    category_id: Optional[int] = None
    author: Optional[str] = None
    publisher: Optional[str] = None
    isbn: Optional[str] = None
    educational_class: Optional[str] = None
    subject: Optional[str] = None
    language: Optional[str] = None
    price: Optional[float] = None
    discounted_price: Optional[float] = None
    stock_quantity: Optional[int] = None
    low_stock_threshold: Optional[int] = None
    sku: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    is_featured: Optional[bool] = None
    is_bestseller: Optional[bool] = None
    is_active: Optional[bool] = None

class ProductOut(ProductBase):
    id: int
    slug: str
    created_at: datetime.datetime
    updated_at: datetime.datetime
    category: Optional[CategoryOut] = None

    class Config:
        from_attributes = True

class ProductDetailOut(ProductOut):
    reviews: List[ReviewOut] = []
    average_rating: Optional[float] = 0.0
    review_count: int = 0

class ProductListResponse(BaseModel):
    items: List[ProductOut]
    total: int
    page: int
    limit: int
    total_pages: int

# ----------------- Cart & Order Schemas -----------------
class CartItemInput(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1)

class OrderItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(1, ge=1)

class OrderCreate(BaseModel):
    customer_name: str
    customer_email: str
    customer_phone: str
    fulfilment_type: str = "delivery"  # "delivery" or "pickup"
    
    # Address details (required for delivery, optional for pickup)
    delivery_address: Optional[str] = None
    city: Optional[str] = "Talegaon Dabhade"
    state: Optional[str] = "Maharashtra"
    pin_code: Optional[str] = None
    order_notes: Optional[str] = None
    
    coupon_code: Optional[str] = None
    payment_method: str = "razorpay"  # "razorpay" or "store_pay"
    items: List[OrderItemCreate]

class OrderItemOut(BaseModel):
    id: int
    product_id: Optional[int]
    product_title: str
    unit_price: float
    quantity: int
    total_price: float
    product: Optional[ProductOut] = None

    class Config:
        from_attributes = True

class OrderOut(BaseModel):
    id: str
    user_id: Optional[int] = None
    customer_name: str
    customer_email: str
    customer_phone: str
    fulfilment_type: str
    delivery_address: Optional[str]
    city: Optional[str]
    state: Optional[str]
    pin_code: Optional[str]
    order_notes: Optional[str]
    
    subtotal: float
    discount_amount: float
    coupon_code: Optional[str]
    delivery_charge: float
    total_amount: float
    
    order_status: str
    payment_status: str
    payment_method: str
    razorpay_order_id: Optional[str]
    razorpay_payment_id: Optional[str]
    upi_utr: Optional[str] = None
    delivery_boy_id: Optional[int] = None
    delivery_boy_name: Optional[str] = None
    
    created_at: datetime.datetime
    items: List[OrderItemOut] = []

    class Config:
        from_attributes = True

class OrderStatusUpdate(BaseModel):
    order_status: Optional[str] = None
    payment_status: Optional[str] = None
    payment_method: Optional[str] = None
    upi_utr: Optional[str] = None
    delivery_boy_id: Optional[int] = None
    notes: Optional[str] = None

# ----------------- Razorpay Schemas -----------------
class RazorpayOrderCreate(BaseModel):
    order_id: str  # Chetan internal order ID

class RazorpayOrderResponse(BaseModel):
    razorpay_order_id: str
    amount: int  # in paise
    currency: str
    key_id: str
    order_id: str
    business_name: str = "Chetan Stationers"
    customer_name: str
    customer_email: str
    customer_phone: str

class RazorpayVerifyPayment(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str
    order_id: str

# ----------------- Coupon Schemas -----------------
class CouponCreate(BaseModel):
    code: str
    discount_percent: float = Field(..., gt=0, le=100)
    min_order_value: float = 0.0
    max_discount_amount: float = 500.0
    is_active: bool = True
    valid_until: Optional[datetime.datetime] = None

class CouponOut(CouponCreate):
    id: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class CouponApplyRequest(BaseModel):
    code: str
    subtotal: float

class CouponApplyResponse(BaseModel):
    valid: bool
    message: str
    discount_amount: float
    final_amount: float
    code: Optional[str] = None

# ----------------- Analytics Schemas -----------------
class AnalyticsSummary(BaseModel):
    total_sales_amount: float
    total_orders_count: int
    monthly_revenue: float
    pending_orders_count: int
    low_stock_products_count: int
    total_customers_count: int
    total_products_count: int
    bestselling_products: List[Any]
    low_stock_items: List[Any]
    recent_orders: List[Any]

# ----------------- Contact Schemas -----------------
class ContactInquiryCreate(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    subject: str
    message: str

class ContactInquiryOut(ContactInquiryCreate):
    id: int
    status: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True
