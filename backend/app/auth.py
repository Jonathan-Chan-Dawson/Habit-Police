from functools import lru_cache
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import Settings, get_settings

_bearer = HTTPBearer(auto_error=False)


@lru_cache
def _jwks_client(supabase_url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json", timeout=10)


def _verify(token: str, settings: Settings) -> UUID:
    supabase_url = settings.supabase_url.rstrip("/")
    if not supabase_url:
        raise jwt.InvalidTokenError("SUPABASE_URL is not configured")
    # The legacy secret is only ever used with HS256 and public keys only with ES256/RS256,
    # so a token cannot pick a weaker check through its own header.
    if jwt.get_unverified_header(token).get("alg") == "HS256":
        key = settings.supabase_jwt_secret.get_secret_value()
        if not key:
            raise jwt.InvalidTokenError("HS256 tokens are not enabled")
        algorithms = ["HS256"]
    else:
        key = _jwks_client(supabase_url).get_signing_key_from_jwt(token).key
        algorithms = ["ES256", "RS256"]
    claims = jwt.decode(
        token,
        key,
        algorithms=algorithms,
        audience="authenticated",
        issuer=f"{supabase_url}/auth/v1",
        options={"require": ["exp", "sub"]},
    )
    return UUID(claims["sub"])


def current_user_id(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UUID:
    if credentials is None:
        if settings.dev_mode:
            return settings.dev_user_id
        raise HTTPException(401, "Missing bearer token", {"WWW-Authenticate": "Bearer"})
    try:
        return _verify(credentials.credentials, settings)
    except jwt.PyJWKClientConnectionError as exc:
        raise HTTPException(503, "Could not reach Supabase to verify the token") from exc
    except (jwt.PyJWTError, ValueError) as exc:
        raise HTTPException(401, "Invalid token", {"WWW-Authenticate": "Bearer"}) from exc


UserId = Annotated[UUID, Depends(current_user_id)]
