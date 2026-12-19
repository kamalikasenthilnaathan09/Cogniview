from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.resume import router as resume_router

app = FastAPI(title="Cogniview API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(resume_router, prefix="/api/resumes")


@app.get("/")
def read_root():
    """Return a welcome message for the Cogniview API."""
    return {"message": "Welcome to Cogniview API"}


@app.get("/health")
def health_check():
    """Return the current health status of the application."""
    return {"status": "healthy", "application": "Cogniview"}
