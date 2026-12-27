import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.routers.admin import router as admin_router
from app.routers.public import router as public_router
from app.security import decode_access_token

settings = get_settings()
SEED_PHOTOS_DIR = Path(__file__).resolve().parent.parent / "seed" / "photos"
logging.getLogger("healthy_bites").setLevel(logging.INFO)
if not logging.getLogger("healthy_bites").handlers:
    handler = logging.StreamHandler()
    handler.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
    logging.getLogger("healthy_bites").addHandler(handler)
    logging.getLogger("healthy_bites").propagate = False

app = FastAPI(title="Healthy Bites API", version="0.1.0")
app.include_router(public_router, prefix="/api")
app.include_router(admin_router, prefix="/api")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def protect_admin_routes(request: Request, call_next):
    path = request.url.path.rstrip("/") or "/"
    if (
        request.method != "OPTIONS"
        and path.startswith("/api/admin")
        and path != "/api/admin/login"
    ):
        authorization = request.headers.get("Authorization", "")
        scheme, _, token = authorization.partition(" ")
        if scheme.lower() != "bearer" or not token:
            return JSONResponse(
                status_code=401,
                content={"detail": "Not authenticated"},
                headers={"WWW-Authenticate": "Bearer"},
            )
        try:
            decode_access_token(token)
        except HTTPException as exc:
            return JSONResponse(
                status_code=exc.status_code,
                content={"detail": exc.detail},
                headers={"WWW-Authenticate": "Bearer"},
            )
    return await call_next(request)

app.mount("/seed-photos", StaticFiles(directory=SEED_PHOTOS_DIR), name="seed-photos")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
