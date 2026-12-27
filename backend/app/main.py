from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.db.database import init_db
from app.routers.auth import router as auth_router
from app.routers.interviews import router as interviews_router
from app.routers.jd import router as jd_router
from app.routers.profile import router as profile_router
from app.routers.resume import router as resume_router
from app.routers.resume_builder import router as resume_builder_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables on application startup."""
    init_db()
    yield


app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/auth")
app.include_router(resume_router, prefix="/api/resumes")
app.include_router(profile_router, prefix="/api/profiles")
app.include_router(interviews_router, prefix="/api/interviews")
app.include_router(jd_router, prefix="/api/jd")
app.include_router(resume_builder_router, prefix="/api/resume-builder")


@app.get("/")
def read_root():
    """Return a welcome message for the Cogniview API."""
    return {"message": "Welcome to Cogniview API"}


@app.get("/health")
def health_check():
    """Return the current health status of the application."""
    return {"status": "healthy", "application": "Cogniview"}
