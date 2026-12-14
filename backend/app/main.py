import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from backend.app.core.config import settings
from backend.app.database.session import engine, Base, SessionLocal
from backend.app.database.seed_data import seed_database_if_empty

# Import routers
from backend.app.routers import auth, products, orders, payments, admin, reviews, contact, delivery


def ensure_order_delivery_columns():
    """Safely adds delivery_boy_id / delivery_boy_name to existing SQLite or PostgreSQL orders tables."""
    try:
        inspector = inspect(engine)
        if "orders" not in inspector.get_table_names():
            return
        cols = {c["name"] for c in inspector.get_columns("orders")}
        with engine.begin() as conn:
            if "delivery_boy_id" not in cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_boy_id INTEGER"))
            if "delivery_boy_name" not in cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_boy_name VARCHAR(255)"))
    except Exception:
        pass


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Ensure upload directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # Create all DB tables & apply safe column migrations
    Base.metadata.create_all(bind=engine)
    ensure_order_delivery_columns()
    
    # Seed sample database
    db = SessionLocal()
    try:
        seed_database_if_empty(db)
    finally:
        db.close()
        
    yield
    # Shutdown logic if any

is_prod = settings.ENVIRONMENT.strip().lower() == "production"

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Full-stack e-commerce REST API for Chetan Stationers, Talegaon, Maharashtra",
    version="1.0.0",
    lifespan=lifespan,
    docs_url=None if is_prod else "/docs",
    redoc_url=None if is_prod else "/redoc",
    openapi_url=None if is_prod else "/openapi.json",
)

# CORS setup for frontend
allowed_origins = [o.strip() for o in settings.ALLOWED_ORIGINS.split(",") if o.strip()]
if not is_prod:
    allowed_origins.append("*")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=not ("*" in allowed_origins),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure upload directory exists and mount static folder
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")

# Include Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(products.router, prefix=settings.API_V1_STR)
app.include_router(orders.router, prefix=settings.API_V1_STR)
app.include_router(payments.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(reviews.router, prefix=settings.API_V1_STR)
app.include_router(contact.router, prefix=settings.API_V1_STR)
app.include_router(delivery.router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "store": "Chetan Stationers, Talegaon",
        "status": "Online",
        "location": "Talegaon Dabhade, Pune, Maharashtra",
        "docs": "/docs",
        "api_v1": settings.API_V1_STR
    }

@app.get("/api/health")
def health_check():
    return {"status": "healthy", "service": "Chetan Stationers Backend API"}
