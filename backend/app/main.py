import os
import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy import inspect, text

from backend.app.core.config import settings
from backend.app.database.session import engine, Base, SessionLocal
from backend.app.database.seed_data import seed_database_if_empty
from backend.app.services.daily_orders_excel_service import (
    save_daily_orders_register_file,
    seconds_until_next_midnight_ist,
)

logger = logging.getLogger(__name__)

# Import routers
from backend.app.routers import auth, products, orders, payments, admin, reviews, contact, delivery

# Optional agency subscription guard (installed on production EC2 server)
try:
    from backend.app.core.subscription_guard import (
        SubscriptionGuardMiddleware,
        get_subscription_state,
        render_suspended_html,
    )
except ImportError:
    SubscriptionGuardMiddleware = None
    get_subscription_state = None
    render_suspended_html = None


def ensure_order_delivery_columns():
    """Safely adds delivery_boy_id, delivery_boy_name & upi_utr to existing SQLite or PostgreSQL orders tables."""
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
            if "upi_utr" not in cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN upi_utr VARCHAR(100)"))
            if "upi_qr_id" not in cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN upi_qr_id VARCHAR(100)"))
    except Exception:
        pass


async def _midnight_ist_daily_excel_scheduler():
    """
    Runs in the background and automatically creates a brand-new daily sheet tab
    in the Daily Orders Excel workbook every night at 00:00 IST.
    """
    while True:
        try:
            wait_sec = seconds_until_next_midnight_ist()
            await asyncio.sleep(wait_sec)
            db = SessionLocal()
            try:
                save_daily_orders_register_file(db)
            finally:
                db.close()
        except asyncio.CancelledError:
            break
        except Exception as e:
            logger.warning(f"Midnight IST Excel register task error: {e}")
            await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Fail-fast in production if insecure default SECRET_KEY is still configured
    if settings.ENVIRONMENT.strip().lower() == "production":
        sec = (settings.SECRET_KEY or "").strip()
        if (
            len(sec) < 32
            or "change_in_production" in sec.lower()
            or "super_secure_production_secret_key" in sec.lower()
            or "replace_with" in sec.lower()
        ):
            raise RuntimeError(
                "Refusing to start in production with a weak or default SECRET_KEY. "
                "Generate a strong 64-char hex secret via: openssl rand -hex 32"
            )

    # Startup: Ensure public upload dir & private reports dir exist
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.PRIVATE_DATA_DIR, exist_ok=True)
    
    # Create all DB tables & apply safe column migrations
    Base.metadata.create_all(bind=engine)
    ensure_order_delivery_columns()
    
    # Seed sample database & refresh today's IST sheet in Excel register
    db = SessionLocal()
    try:
        seed_database_if_empty(db)
        try:
            save_daily_orders_register_file(db)
        except Exception as e:
            logger.warning(f"Initial daily orders Excel build skipped: {e}")
    finally:
        db.close()

    midnight_task = asyncio.create_task(_midnight_ist_daily_excel_scheduler())
    try:
        yield
    finally:
        midnight_task.cancel()
        try:
            await midnight_task
        except asyncio.CancelledError:
            pass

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
    expose_headers=["X-QR-Mode"],
)

if SubscriptionGuardMiddleware is not None:
    app.add_middleware(SubscriptionGuardMiddleware)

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
    """
    Meaningful health check used by Docker HEALTHCHECK and monitoring:
    verifies both FastAPI responsiveness and live DB connectivity (SELECT 1).
    """
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {
            "status": "healthy",
            "database": "connected",
            "service": "Chetan Stationers Backend API",
        }
    except Exception as exc:
        logger.error(f"Health check failed — database unreachable: {exc}")
        return JSONResponse(
            status_code=503,
            content={
                "status": "unhealthy",
                "database": "disconnected",
                "service": "Chetan Stationers Backend API",
            },
        )


@app.get("/api/subscription-status")
def subscription_status():
    if get_subscription_state is None:
        return {"status": "active", "overdue_days": 0, "warning_message": ""}
    st = get_subscription_state()
    return {
        "status": st.get("status", "active"),
        "overdue_days": st.get("overdue_days", 0),
        "warning_message": st.get("warning_message", ""),
    }


@app.api_route(
    "/api/internal/caddy-gate",
    methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    include_in_schema=False,
)
def caddy_gate():
    if get_subscription_state is not None:
        st = get_subscription_state()
        if st.get("status") == "suspended":
            html_body = (
                render_suspended_html(st.get("suspended_message", ""))
                if render_suspended_html
                else "Service Temporarily Unavailable"
            )
            return HTMLResponse(content=html_body, status_code=503)
    return Response(status_code=200)
