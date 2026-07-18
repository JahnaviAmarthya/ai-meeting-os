"""
Outbound email for notifications (meeting summaries, action-item
reminders, due-date alerts). Uses smtplib directly rather than a
provider SDK so any standard SMTP relay works (Gmail, SES, Postmark,
Mailgun all expose SMTP). If SMTP isn't configured, `send_email` logs
and returns False rather than raising — email delivery is a "nice to
have" layered on top of the in-app Notification record, which always
gets created regardless of whether the email actually goes out.
"""
import logging
import smtplib
from email.mime.text import MIMEText

from app.core.config import settings

logger = logging.getLogger(__name__)


def send_email(to_email: str, subject: str, body_text: str) -> bool:
    if not settings.SMTP_HOST or not settings.SMTP_USER:
        logger.info("SMTP not configured — skipping email to %s: %s", to_email, subject)
        return False

    message = MIMEText(body_text)
    message["Subject"] = subject
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = to_email

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM_EMAIL, [to_email], message.as_string())
        return True
    except Exception:
        logger.exception("Failed to send email to %s", to_email)
        return False
