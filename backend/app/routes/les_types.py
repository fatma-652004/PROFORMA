from typing import List

from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.db_models import Type,Nature,Class
from app.dependencies import get_db
from app.models.f1Mod import NatureSchema
 
router = APIRouter(prefix="/caracteristiques_action", tags=["Caracteristiques_action"])


@router.get("/get_type/{id_type}/",response_model=str)
async def get_type(id_type:str,session: AsyncSession = Depends(get_db)):
    tt=(await session.execute(select(Type.name_type).where(Type.id_type == id_type))).scalar_one_or_none()
    if not tt:
        raise HTTPException(status_code=404, detail="Type non trouvé !")
    return tt



@router.get("/get_nature/{id_nature}/",response_model=str)
async def get_nature(id_nature:str,session: AsyncSession = Depends(get_db)):
    nn=(await session.execute(select(Nature.name_nature).where(Nature.id_nature == id_nature))).scalar_one_or_none()
    if not nn:
        raise HTTPException(status_code=404, detail="Nature non trouvé !")
    return nn


@router.get("/get_classe/{id_class}/",response_model=str)
async def get_class(id_class:str,session: AsyncSession = Depends(get_db)):
    cc=(await session.execute(select(Class.name_class).where(Class.id_class == id_class))).scalar_one_or_none()
    if not cc:
        raise HTTPException(status_code=404, detail="Classe non trouvé !")
    return cc

@router.get("/getAllN",response_model=List[NatureSchema])
async def getN(session: AsyncSession = Depends(get_db)):
    nn=(await session.execute(select(Nature))).scalars().all()
    if not nn:
        raise HTTPException(status_code=404, detail="Nature non trouvé !")
    return nn
