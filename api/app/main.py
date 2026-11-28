"""Speak scoring API: app factory.

    routes/    HTTP only: validate input, call a service, return a schema
    services/  one capability each (audio, transcriber, pronunciation, prosody, scoring, jobs, auth, ...)
    domain/    pure scoring logic, no I/O
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import container as container_mod
from .routes import dictionary, health, takes

logging.basicConfig(level=logging.INFO)


def create_app(c: container_mod.Container | None = None) -> FastAPI:
    c = c or container_mod.build()

    @asynccontextmanager
    async def lifespan(_app):
        if c.settings.load_models_on_start:
            c.load_models_in_background()
        yield

    app = FastAPI(title="Speak API", version="0.2.0", lifespan=lifespan)
    app.state.container = c
    app.add_middleware(CORSMiddleware, allow_origins=c.settings.cors_origins, allow_methods=["GET", "POST"],
                       allow_headers=["Authorization", "Content-Type"], max_age=3600)
    for r in (health.router, takes.router, dictionary.router):
        app.include_router(r)
    return app


app = create_app()
