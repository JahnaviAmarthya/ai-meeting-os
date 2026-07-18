"""
Google OAuth login. Flow:
  1. Frontend redirects the browser to GET /api/auth/google/login
  2. Google redirects back to /api/auth/google/callback with a `code`
  3. We exchange the code for the user's Google profile, upsert a User,
     and redirect to the frontend with our own JWT pair in the query
     string (frontend reads it once and stores it, then strips the URL).
"""
from authlib.integrations.starlette_client import OAuth
from fastapi import APIRouter, Depends, Request
from fastapi.responses import RedirectResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, create_refresh_token
from app.db.session import get_db
from app.models.user import User

router = APIRouter(prefix="/auth/google", tags=["auth"])

oauth = OAuth()
oauth.register(
    name="google",
    client_id=settings.GOOGLE_CLIENT_ID,
    client_secret=settings.GOOGLE_CLIENT_SECRET,
    server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
    client_kwargs={"scope": "openid email profile"},
)


@router.get("/login")
async def google_login(request: Request):
    return await oauth.google.authorize_redirect(request, settings.GOOGLE_REDIRECT_URI)


@router.get("/callback")
async def google_callback(request: Request, db: Session = Depends(get_db)):
    token = await oauth.google.authorize_access_token(request)
    profile = token.get("userinfo") or await oauth.google.parse_id_token(request, token)

    user = db.query(User).filter(User.google_id == profile["sub"]).first()
    if not user:
        user = db.query(User).filter(User.email == profile["email"]).first()

    if user:
        user.google_id = profile["sub"]
        user.avatar_url = user.avatar_url or profile.get("picture")
    else:
        user = User(
            email=profile["email"],
            full_name=profile.get("name", profile["email"].split("@")[0]),
            google_id=profile["sub"],
            avatar_url=profile.get("picture"),
            is_verified=True,
        )
        db.add(user)

    db.commit()
    db.refresh(user)

    access = create_access_token(str(user.id))
    refresh = create_refresh_token(str(user.id))
    return RedirectResponse(f"{settings.FRONTEND_URL}/oauth/callback?access_token={access}&refresh_token={refresh}")
