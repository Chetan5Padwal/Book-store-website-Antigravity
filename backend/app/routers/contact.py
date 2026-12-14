from typing import Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.database.session import get_db
from backend.app.models.entities import ContactInquiry
from backend.app.schemas.models import ContactInquiryCreate, ContactInquiryOut

router = APIRouter(prefix="/contact", tags=["Contact & Shop Info"])

@router.get("/info")
def get_store_info() -> Dict[str, Any]:
    return {
        "store_name": settings.STORE_NAME,
        "location": settings.STORE_LOCATION,
        "city": "Talegaon Dabhade",
        "district": "Pune",
        "state": "Maharashtra",
        "pincode": "410506",
        "phone": settings.STORE_PHONE,
        "email": settings.STORE_EMAIL,
        "whatsapp": settings.STORE_WHATSAPP,
        "upi_id": settings.STORE_UPI_ID,
        "gstin": settings.STORE_GSTIN,
        "state_code": settings.STORE_STATE_CODE,
        "whatsapp_link": f"https://wa.me/{settings.STORE_WHATSAPP}?text=Hello%20Chetan%20Stationers,%20I%20have%20an%20inquiry%20regarding%20books/stationery.",
        "google_maps_embed": "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3778.694247852969!2d73.67389147519702!3d18.72264628240899!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bc2b1da79f3dbb7%3A0x6b4f7a2db12b489!2sTalegaon%20Dabhade%2C%20Maharashtra!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin",
        "business_hours": "Monday - Sunday: 9:00 AM - 9:30 PM (Open 7 Days)",
        "landmarks": "F-1, Shrirang Vihar, Talegaon Dabhade, Pune 410506"
    }

@router.post("", response_model=ContactInquiryOut, status_code=status.HTTP_201_CREATED)
def submit_contact_inquiry(inquiry_in: ContactInquiryCreate, db: Session = Depends(get_db)):
    inquiry = ContactInquiry(
        name=inquiry_in.name.strip(),
        email=inquiry_in.email.strip().lower(),
        phone=inquiry_in.phone,
        subject=inquiry_in.subject.strip(),
        message=inquiry_in.message.strip()
    )
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.get("/whatsapp-webhook")
def verify_whatsapp_webhook(
    hub_mode: Optional[str] = Query(None, alias="hub.mode"),
    hub_verify_token: Optional[str] = Query(None, alias="hub.verify_token"),
    hub_challenge: Optional[str] = Query(None, alias="hub.challenge"),
):
    """Meta WhatsApp Cloud API Webhook verification handshake."""
    if hub_mode == "subscribe" and hub_verify_token == settings.WHATSAPP_WEBHOOK_VERIFY_TOKEN:
        return Response(content=hub_challenge or "", media_type="text/plain")
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid webhook verify token.")


@router.post("/whatsapp-webhook")
async def receive_whatsapp_webhook(request: Request):
    """Receives Meta WhatsApp delivery status updates cleanly (returns 200 OK)."""
    return {"status": "received"}
