import os

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

load_dotenv()

from .routers import funds, insights, kite, portfolio  # noqa: E402

app = FastAPI(title="Portfolio Overlap Analyzer", version="0.1.0")

frontend_origin = os.environ.get("FRONTEND_ORIGIN", "http://localhost:5173")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[frontend_origin, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(funds.router, prefix="/api")
app.include_router(portfolio.router, prefix="/api")
app.include_router(insights.router, prefix="/api")
app.include_router(kite.router, prefix="/api")


@app.get("/api/health")
def health():
    return {"status": "ok"}
