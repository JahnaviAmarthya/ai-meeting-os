"""
Import every model module here so `Base.metadata` is fully populated
when Alembic's env.py does `from app.models import *` for autogenerate.
"""
from app.models.action_item import ActionItem  # noqa: F401
from app.models.document import Document, Notification  # noqa: F401
from app.models.meeting import Meeting  # noqa: F401
from app.models.transcript import Transcript  # noqa: F401
from app.models.user import User  # noqa: F401
