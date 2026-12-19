import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    ENVIRONMENT: str = "development"  # Set to "production" on VPS to hide /docs & restrict CORS
    ALLOWED_ORIGINS: str = "http://localhost:3000,http://localhost:3001,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:3001"
    PROJECT_NAME: str = "Chetan Stationers, Talegaon"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = "chetan_stationers_secret_key_change_in_production_2026_xyz"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database URL: default SQLite, easy swap to PostgreSQL
    DATABASE_URL: str = "sqlite:///./chetan_stationers.db"
    
    # Payment Gateway Configuration (Razorpay)
    # PAYMENT_MODE: "live" (real Razorpay live keys rzp_live_*),
    #               "test" (real Razorpay test keys rzp_test_*),
    #               "simulator" (offline dev simulator only — never use in production)
    PAYMENT_MODE: str = "live"
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: Optional[str] = None
    ENABLE_COD: bool = True
    ENABLE_STORE_PAY: bool = True
    
    # Business Details
    STORE_NAME: str = "Chetan Stationers"
    STORE_LOCATION: str = "F-1, Shrirang Vihar, Talegaon Dabhade, Pune, Maharashtra 410506"
    STORE_PHONE: str = "+91 78409 73494"
    STORE_EMAIL: str = "chetanstationers.talegaon@gmail.com"
    STORE_WHATSAPP: str = "917840973494"
    STORE_UPI_ID: str = "7840973494@ybl"
    STORE_GSTIN: str = ""
    STORE_STATE_CODE: str = "27"
    
    # Media and Uploads (public product images) vs Private Reports (NEVER mounted publicly)
    UPLOAD_DIR: str = os.path.join(os.getcwd(), "uploads")
    PRIVATE_DATA_DIR: str = os.path.join(os.getcwd(), "private_reports")
    
    # Delivery Config
    FREE_DELIVERY_THRESHOLD: float = 499.0
    STANDARD_DELIVERY_CHARGE: float = 40.0

    # Automated Customer WhatsApp Notifications (Meta WhatsApp Cloud API)
    WHATSAPP_CLOUD_ENABLED: bool = False
    WHATSAPP_PHONE_NUMBER_ID: str = ""
    WHATSAPP_ACCESS_TOKEN: str = ""
    WHATSAPP_TEMPLATE_NAME: str = "order_confirmation"
    WHATSAPP_TEMPLATE_LANG: str = "en"
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: str = "chetan_wa_verify_2026"
    
    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
