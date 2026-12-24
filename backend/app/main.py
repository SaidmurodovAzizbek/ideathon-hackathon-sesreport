from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .config import Settings, get_settings
from .db import Base, make_engine, make_sessionmaker
from .routers import admin, market, owner, promos, reports, stores
from .seed import seed_demo


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    app = FastAPI(title="SesReport + Click & Collect API", version="0.2.0")
    engine = make_engine(settings.database_url)
    Base.metadata.create_all(engine)
    app.state.settings = settings
    app.state.sessionmaker = make_sessionmaker(engine)
    if settings.seed_demo:
        with app.state.sessionmaker() as db:
            seed_demo(db)

    app.add_middleware(
        CORSMiddleware, allow_origins=settings.cors_origins, allow_methods=["*"], allow_headers=["*"],
    )
    for r in (stores, reports, promos, market, owner, admin):
        app.include_router(r.router)
    settings.media_dir.mkdir(parents=True, exist_ok=True)
    app.mount("/media", StaticFiles(directory=settings.media_dir), name="media")

    @app.get("/api/health", tags=["meta"])
    def health() -> dict:
        return {"ok": True}

    return app
