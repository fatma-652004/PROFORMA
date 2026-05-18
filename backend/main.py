from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import engine, Base
from app.db_models import *

from app.routes import formation 
from app.routes import organism 
from app.routes import f001 
from app.routes import f004 
from app.routes import f008 
from app.routes import employee 
from app.routes import participation
from app.routes import les_types
from app.routes import mail
from app.routes import convocation
from app.routes import formulaires
from app.routes import metabase
from app.routes import ml
from app.routes import automation

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield

app = FastAPI(lifespan=lifespan)


# ── Autoriser les requêtes depuis React (localhost:5173 = Vite) ──
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
        "http://localhost:5678",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(formation.router)
app.include_router(f001.router)
app.include_router(f004.router)
app.include_router(f008.router)
app.include_router(employee.router)
app.include_router(organism.router)
app.include_router(participation.router)
app.include_router(les_types.router)
app.include_router(mail.router)
app.include_router(convocation.router)
app.include_router(formulaires.router)
app.include_router(metabase.router)
app.include_router(ml.router)
app.include_router(automation.router)






@app.get("/")
def home():
    return {"message": "Welcome to STIP Training System API"}



