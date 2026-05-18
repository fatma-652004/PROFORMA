from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.db_models import Organism
from app.dependencies import get_db

from app.models.organismMod import orgAdd,orgBase
 
router = APIRouter(prefix="/organism", tags=["Organism"])

@router.post("/ajouter_organism/",response_model=orgBase, status_code=status.HTTP_201_CREATED)
async def aj_formation(payload:orgAdd,session: AsyncSession = Depends(get_db)):
    
    frr=(await session.execute(select(Organism).where(Organism.id_organism == payload.id_organism))).scalar_one_or_none()
    if frr:
        raise HTTPException(status_code=409, detail="Cette organisme existe déja dans la base de données !")
    
    new_org = Organism(
        id_organism=payload.id_organism,
        name_organism=payload.name_organism,
        email_organism=payload.email_organism,
        organism_location=payload.organism_location,
    )
    session.add(new_org)
    await session.commit()
    await session.refresh(new_org)
    return new_org


@router.get("/consulter/{id_org}/",response_model=orgBase)
async def getO(id_org:str,session: AsyncSession = Depends(get_db)):
    orgg=(await session.execute(select(Organism).where(Organism.id_organism == id_org))).scalar_one_or_none()
    if not orgg:
        raise HTTPException(status_code=404, detail="Organisme non trouvé !")
    return orgg

@router.get("/get_orgName/{id_org}/",response_model=str)
async def get_OrgN(id_org:str,session: AsyncSession = Depends(get_db)):
    cc=(await session.execute(select(Organism.name_organism).where(Organism.id_organism == id_org))).scalar_one_or_none()
    if not cc:
        raise HTTPException(status_code=404, detail="Classe non trouvé !")
    return cc   
