import re
import logging
from typing import Optional
import requests
from backend.app.core.config import settings
from backend.app.models.entities import Order

logger = logging.getLogger(__name__)


def normalize_indian_phone(phone: Optional[str]) -> Optional[str]:
    """
    Normalizes an Indian phone number to E.164 digits without '+' (e.g. '917840973494').
    Returns None if fewer than 10 digits.
    """
    if not phone:
        return None
    digits = re.sub(r"\D", "", str(phone))
    if len(digits) == 10:
        return f"91{digits}"
    if len(digits) == 11 and digits.startswith("0"):
        return f"91{digits[1:]}"
    if len(digits) >= 12:
        return digits
    return None


def build_order_items_summary(order: Order, max_items: int = 8) -> str:
    items = list(order.items or [])
    if not items:
        return "Books & Stationery Order"
    lines = []
    for idx, it in enumerate(items[:max_items], 1):
        lines.append(f"{idx}. {it.product_title} x{it.quantity} (₹{it.total_price:.0f})")
    if len(items) > max_items:
        lines.append(f"+ {len(items) - max_items} more item(s)")
    return ", ".join(lines)


class WhatsAppNotificationService:
    """
    Sends automated WhatsApp order confirmation messages to customers via the
    official Meta WhatsApp Cloud API once payment succeeds (or order confirms).

    Requires in .env:
      WHATSAPP_CLOUD_ENABLED=true
      WHATSAPP_PHONE_NUMBER_ID="<Meta Phone Number ID>"
      WHATSAPP_ACCESS_TOKEN="<Meta Permanent System User Access Token>"
      WHATSAPP_TEMPLATE_NAME="order_confirmation"   # Approved Meta Utility template
      WHATSAPP_TEMPLATE_LANG="en"
    """

    GRAPH_API_VERSION = "v21.0"

    def is_configured(self) -> bool:
        return bool(
            settings.WHATSAPP_CLOUD_ENABLED
            and (settings.WHATSAPP_PHONE_NUMBER_ID or "").strip()
            and (settings.WHATSAPP_ACCESS_TOKEN or "").strip()
        )

    def send_order_confirmation(self, order: Order) -> bool:
        """
        Sends an order confirmation template message to the customer's WhatsApp number.
        Never raises exceptions into the payment/checkout request path.
        """
        if not self.is_configured():
            return False

        to_number = normalize_indian_phone(order.customer_phone)
        if not to_number:
            logger.warning(f"Cannot send WhatsApp to order {order.id}: invalid phone '{order.customer_phone}'")
            return False

        items_summary = build_order_items_summary(order)
        # Meta template body variables cannot contain newlines or tabs; keep compact & clean
        items_summary = re.sub(r"[\r\n\t]+", " ", items_summary)[:900]
        total_str = f"₹{order.total_amount:.2f}"
        fulfilment_str = (
            "Store Pickup (Chetan Stationers, Talegaon)"
            if order.fulfilment_type == "pickup"
            else f"Home Delivery ({order.city or 'Talegaon Dabhade'})"
        )

        url = f"https://graph.facebook.com/{self.GRAPH_API_VERSION}/{settings.WHATSAPP_PHONE_NUMBER_ID.strip()}/messages"
        headers = {
            "Authorization": f"Bearer {settings.WHATSAPP_ACCESS_TOKEN.strip()}",
            "Content-Type": "application/json",
        }

        template_name = (settings.WHATSAPP_TEMPLATE_NAME or "order_confirmation").strip()
        template_lang = (settings.WHATSAPP_TEMPLATE_LANG or "en").strip()

        # Utility template with 5 body parameters:
        # {{1}} Customer Name
        # {{2}} Order ID
        # {{3}} Items Summary
        # {{4}} Total Amount (e.g. ₹525.00)
        # {{5}} Fulfilment Mode
        payload = {
            "messaging_product": "whatsapp",
            "recipient_type": "individual",
            "to": to_number,
            "type": "template",
            "template": {
                "name": template_name,
                "language": {"code": template_lang},
                "components": [
                    {
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": order.customer_name or "Customer"},
                            {"type": "text", "text": order.id},
                            {"type": "text", "text": items_summary},
                            {"type": "text", "text": total_str},
                            {"type": "text", "text": fulfilment_str},
                        ],
                    }
                ],
            },
        }

        try:
            resp = requests.post(url, headers=headers, json=payload, timeout=8)
            if 200 <= resp.status_code < 300:
                logger.info(f"WhatsApp confirmation sent to {to_number} for order {order.id}.")
                return True
            logger.error(
                f"WhatsApp Cloud API error ({resp.status_code}) for order {order.id}: {resp.text}"
            )
            return False
        except Exception as e:
            logger.error(f"WhatsApp Cloud API request failed for order {order.id}: {e}")
            return False


whatsapp_service = WhatsAppNotificationService()
