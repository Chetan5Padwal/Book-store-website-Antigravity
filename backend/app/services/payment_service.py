import hmac
import hashlib
import logging
import time
from typing import Dict, Any, Optional, List
import requests
import razorpay
from fastapi import HTTPException, status
from backend.app.core.config import settings

logger = logging.getLogger(__name__)


class RazorpayService:
    def __init__(self):
        self.mode = (settings.PAYMENT_MODE or "live").strip().lower()
        self.key_id = (settings.RAZORPAY_KEY_ID or "").strip()
        self.key_secret = (settings.RAZORPAY_KEY_SECRET or "").strip()
        self.webhook_secret = (settings.RAZORPAY_WEBHOOK_SECRET or "").strip()

        self.client = None
        if self.is_razorpay_configured():
            try:
                self.client = razorpay.Client(auth=(self.key_id, self.key_secret))
            except Exception as e:
                logger.error(f"Failed to initialize Razorpay Client: {e}")
                self.client = None

    def is_razorpay_configured(self) -> bool:
        """
        Returns True only when real Razorpay API keys (rzp_live_* or rzp_test_*)
        and non-placeholder secrets are configured.
        """
        if not self.key_id or not self.key_secret:
            return False
        if "REPLACE_WITH" in self.key_id or "REPLACE_WITH" in self.key_secret:
            return False
        if not (self.key_id.startswith("rzp_live_") or self.key_id.startswith("rzp_test_")):
            return False
        if self.mode == "live" and not self.key_id.startswith("rzp_live_"):
            logger.warning("PAYMENT_MODE is 'live' but RAZORPAY_KEY_ID does not start with 'rzp_live_'.")
            return False
        return True

    def create_order(self, amount: float, receipt: str, notes: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        """
        Creates a verified Razorpay order in paise (INR) on the backend.
        1 INR = 100 paise.
        """
        amount_in_paise = int(round(amount * 100))
        if amount_in_paise <= 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Order total must be greater than ₹0 for online payment."
            )

        # Offline simulator is ONLY allowed if PAYMENT_MODE is explicitly set to "simulator"
        if self.mode == "simulator":
            mock_order_id = f"order_sim_{receipt.replace('-', '_')}"
            logger.info(f"[SIMULATOR MODE] Created simulated Razorpay order: {mock_order_id}")
            return {
                "id": mock_order_id,
                "amount": amount_in_paise,
                "currency": "INR",
                "receipt": receipt,
                "status": "created"
            }

        if not self.is_razorpay_configured() or not self.client:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    "Online payments (Razorpay) are not activated yet. "
                    "Please choose Cash on Delivery or Pay at Shop, or configure live Razorpay API keys."
                )
            )

        data = {
            "amount": amount_in_paise,
            "currency": "INR",
            "receipt": receipt,
            "notes": notes or {
                "store": "Chetan Stationers, Talegaon",
                "receipt": receipt
            },
            "payment_capture": 1  # Auto-capture payment upon authorization
        }

        try:
            order = self.client.order.create(data=data)
            return order
        except Exception as e:
            logger.error(f"Razorpay order creation failed for {receipt}: {e}")
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Could not initialize Razorpay checkout. Please try again or use Cash on Delivery."
            )

    def verify_payment_signature(
        self, razorpay_order_id: str, razorpay_payment_id: str, razorpay_signature: str
    ) -> bool:
        """
        Verifies Razorpay HMAC SHA256 payment signature on the server.
        Never marks an order as paid from frontend responses alone.
        """
        if self.mode == "simulator" and razorpay_signature == "simulator_signature_approved":
            return True

        if not self.key_secret:
            logger.error("RAZORPAY_KEY_SECRET is missing; cannot verify signature.")
            return False

        try:
            msg = f"{razorpay_order_id}|{razorpay_payment_id}"
            generated_signature = hmac.new(
                self.key_secret.encode("utf-8"),
                msg.encode("utf-8"),
                hashlib.sha256
            ).hexdigest()

            is_valid = hmac.compare_digest(generated_signature, razorpay_signature)
            if not is_valid:
                logger.warning(f"Razorpay signature mismatch for order {razorpay_order_id}")
            return is_valid
        except Exception as e:
            logger.error(f"Razorpay verification error: {e}")
            return False

    def verify_webhook_signature(self, webhook_body: bytes, webhook_signature: str) -> bool:
        """
        Strictly verifies incoming Razorpay webhook signature using RAZORPAY_WEBHOOK_SECRET.
        Rejects webhooks if webhook secret is not configured.
        """
        if not self.webhook_secret or "REPLACE_WITH" in self.webhook_secret:
            logger.error("RAZORPAY_WEBHOOK_SECRET is not configured; rejecting unverified webhook.")
            return False

        try:
            expected_signature = hmac.new(
                self.webhook_secret.encode("utf-8"),
                webhook_body,
                hashlib.sha256
            ).hexdigest()
            return hmac.compare_digest(expected_signature, webhook_signature)
        except Exception as e:
            logger.error(f"Webhook signature verification error: {e}")
            return False

    def fetch_payment_details(self, razorpay_payment_id: str) -> Optional[Dict[str, Any]]:
        """
        Safely fetches payment entity from Razorpay API to read exact payment method
        (upi/card/netbanking/wallet) and acquirer_data.rrn (12-digit UPI UTR).
        Never raises into checkout/export flows.
        """
        if not razorpay_payment_id or not self.client or self.mode == "simulator":
            return None
        try:
            return self.client.payment.fetch(razorpay_payment_id)
        except Exception as e:
            logger.warning(f"Could not fetch Razorpay payment details for {razorpay_payment_id}: {e}")
            return None

    @staticmethod
    def extract_upi_utr(payment_entity: Optional[Dict[str, Any]]) -> Optional[str]:
        """Extracts UPI UTR / RRN number from a Razorpay payment entity."""
        if not isinstance(payment_entity, dict):
            return None
        acquirer = payment_entity.get("acquirer_data") or {}
        if isinstance(acquirer, dict):
            for key in ("rrn", "upi_transaction_id", "bank_transaction_id", "auth_code"):
                val = acquirer.get(key)
                if val and str(val).strip():
                    return str(val).strip()
        for key in ("rrn", "utr", "upi_utr"):
            val = payment_entity.get(key)
            if val and str(val).strip():
                return str(val).strip()
        return None

    def create_upi_qr_code(self, order_id: str, amount: float, customer_name: str = "") -> Optional[Dict[str, Any]]:
        """
        Creates a dynamic single-use, fixed-amount UPI QR Code via Razorpay QR Codes API
        (POST /v1/payments/qr_codes) so doorstep UPI payments auto-verify in real time.
        Returns None gracefully if Razorpay is not configured or QR Codes add-on is disabled.
        """
        if not self.is_razorpay_configured() or self.mode == "simulator":
            return None
        amount_paise = int(round(float(amount or 0) * 100))
        if amount_paise < 100:
            return None

        payload = {
            "type": "upi_qr",
            "name": (settings.STORE_NAME or "Chetan Stationers")[:80],
            "usage": "single_use",
            "fixed_amount": True,
            "payment_amount": amount_paise,
            "description": f"Order {order_id}",
            "close_by": int(time.time()) + 7200,  # Valid for 2 hours
            "notes": {
                "order_id": order_id,
                "customer_name": (customer_name or "")[:100],
                "store": settings.STORE_NAME or "Chetan Stationers",
            },
        }
        try:
            resp = requests.post(
                "https://api.razorpay.com/v1/payments/qr_codes",
                auth=(self.key_id, self.key_secret),
                json=payload,
                timeout=10,
            )
            if resp.status_code in (200, 201):
                data = resp.json()
                if data.get("id") and data.get("image_url"):
                    return data
            logger.info(
                f"Razorpay QR Codes API returned {resp.status_code} for {order_id}; falling back to direct UPI QR."
            )
            return None
        except Exception as e:
            logger.warning(f"Razorpay QR Code creation skipped for {order_id}: {e}")
            return None

    def fetch_qr_code(self, qr_id: str) -> Optional[Dict[str, Any]]:
        """Fetches a Razorpay QR Code object (for image_url & status)."""
        if not qr_id or not self.is_razorpay_configured() or self.mode == "simulator":
            return None
        try:
            resp = requests.get(
                f"https://api.razorpay.com/v1/payments/qr_codes/{qr_id}",
                auth=(self.key_id, self.key_secret),
                timeout=8,
            )
            if resp.status_code == 200:
                return resp.json()
            return None
        except Exception as e:
            logger.warning(f"Could not fetch Razorpay QR {qr_id}: {e}")
            return None

    def fetch_qr_code_payments(self, qr_id: str) -> List[Dict[str, Any]]:
        """Fetches live payments received against a specific Razorpay QR Code."""
        if not qr_id or not self.is_razorpay_configured() or self.mode == "simulator":
            return []
        try:
            resp = requests.get(
                f"https://api.razorpay.com/v1/payments/qr_codes/{qr_id}/payments",
                auth=(self.key_id, self.key_secret),
                timeout=8,
            )
            if resp.status_code == 200:
                return resp.json().get("items", []) or []
            return []
        except Exception as e:
            logger.warning(f"Could not fetch payments for Razorpay QR {qr_id}: {e}")
            return []


razorpay_service = RazorpayService()
