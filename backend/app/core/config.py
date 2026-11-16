import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "Chaitanya Stationers, Talegaon"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = "chaitanya_stationers_secret_key_change_in_production_2026_xyz"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # Database URL: default SQLite, easy swap to PostgreSQL
    DATABASE_URL: str = "sqlite:///./chaitanya_stationers.db"
    
    # Razorpay Test Credentials (can be overridden via .env)
    RAZORPAY_KEY_ID: str = "rzp_test_ChaitanyaStationers"
    RAZORPAY_KEY_SECRET: str = "secret_ChaitanyaTestKey_2026"
    RAZORPAY_WEBHOOK_SECRET: Optional[str] = "webhook_secret_talegaon_2026"
    
    # Business Details
    STORE_NAME: str = "Chaitanya Stationers"
    STORE_LOCATION: str = "Station Road, Talegaon Dabhade, Pune, Maharashtra 410506"
    STORE_PHONE: str = "+91 98220 12345"
    STORE_EMAIL: str = "chaitanyastationers.talegaon@gmail.com"
    STORE_WHATSAPP: str = "919822012345"
    
    # Media and Uploads
    UPLOAD_DIR: str = os.path.join(os.getcwd(), "uploads")
    
    # Delivery Config
    FREE_DELIVERY_THRESHOLD: float = 499.0
    STANDARD_DELIVERY_CHARGE: float = 40.0
    
    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()
