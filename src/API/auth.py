"""
JWT authentication helpers.

Login and register return a signed token. Protected routes depend on
`get_current_user_id`, which reads the user id from the token instead of
trusting an id sent by the client.
"""
import os
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

JWT_ALGORITHM = 'HS256'
JWT_EXPIRE_MINUTES = int(os.getenv('JWT_EXPIRE_MINUTES', '480'))  # 8 hours
# Tolerated clock difference. Docker Desktop's VM clock drifts and is corrected in jumps;
# without leeway a fresh token can look 'issued in the future' and get rejected.
JWT_LEEWAY_SECONDS = 120

# auto_error=False so a missing header gives our own 401 instead of FastAPI's 403
bearer_scheme = HTTPBearer(auto_error=False)


def get_jwt_secret() -> str:
    secret = os.getenv('JWT_SECRET')
    if not secret:
        raise RuntimeError("JWT_SECRET is not set. Copy .env.example to .env and fill it in.")
    if len(secret) < 32:
        raise RuntimeError("JWT_SECRET must be at least 32 characters long.")
    return secret


def create_access_token(user_id: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        'sub': str(user_id),  # JWT spec: subject must be a string
        'iat': now,
        'exp': now + timedelta(minutes=JWT_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={'WWW-Authenticate': 'Bearer'},
    )


def get_current_user_id(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> int:
    if credentials is None:
        raise _unauthorized("Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, get_jwt_secret(), algorithms=[JWT_ALGORITHM],
                             leeway=JWT_LEEWAY_SECONDS)
        return int(payload['sub'])
    except jwt.ExpiredSignatureError:
        raise _unauthorized("Session expired, please log in again")
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise _unauthorized("Invalid token")


def require_same_user(user_id: int, current_user_id: int) -> None:
    """Users may only read or change their own data."""
    if user_id != current_user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed")
