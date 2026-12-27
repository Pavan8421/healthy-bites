import logging

import httpx

from app.config import get_settings
from app.models import Order, Review

logger = logging.getLogger("healthy_bites.email")
BREVO_URL = "https://api.brevo.com/v3/smtp/email"


def send_admin_email(subject: str, body: str) -> None:
    settings = get_settings()
    if not settings.brevo_api_key or not settings.email_from:
        logger.info("Skipping admin email %r: BREVO_API_KEY or EMAIL_FROM is not set", subject)
        return

    payload = {
        "sender": {"name": settings.email_from_name, "email": settings.email_from},
        "to": [{"email": settings.notify_email}],
        "subject": subject,
        "textContent": body,
    }
    try:
        response = httpx.post(
            BREVO_URL,
            headers={
                "accept": "application/json",
                "content-type": "application/json",
                "api-key": settings.brevo_api_key,
            },
            json=payload,
            timeout=10.0,
        )
        if response.is_error:
            logger.error("Brevo email failed for %r: %s %s", subject, response.status_code, response.text)
            return
        logger.info("Sent admin email %r", subject)
    except Exception:
        logger.exception("Brevo email failed for %r", subject)


def notify_new_order(order: Order) -> None:
    lines = [
        f"Order: {order.order_number}",
        f"Name: {order.customer_name}",
        f"Email: {order.customer_email}",
        f"Phone: {order.customer_phone}",
        f"Address: {order.delivery_address}",
        f"PIN: {order.pin_code}",
        f"Remarks: {order.remarks or '-'}",
        "",
        "Items:",
    ]
    for item in order.items:
        lines.append(
            f"- {item.product_name}, {item.size.value} x {item.quantity} = ₹{item.line_total_inr}"
        )
    lines.extend(["", f"Total: ₹{order.total_inr}"])
    send_admin_email(f"New order {order.order_number}", "\n".join(lines))


def notify_new_review(review: Review) -> None:
    body = "\n".join(
        [
            f"Name: {review.customer_name}",
            f"Rating: {review.rating}",
            f"Review: {review.body}",
        ]
    )
    send_admin_email(f"New review from {review.customer_name}", body)
