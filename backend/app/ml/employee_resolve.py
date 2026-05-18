from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db_models import Department, Employee


async def resolve_employee_by_identity(
    session: AsyncSession,
    name_emp: str,
    id_department: str,
    occupation: str | None = None,
) -> Employee:
    """Resolve employee by display name, department id, and optional job title."""
    name = name_emp.strip()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le nom de l'employé est obligatoire",
        )
    if not id_department or not id_department.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le département est obligatoire",
        )

    result = await session.execute(
        select(Employee)
        .options(selectinload(Employee.department))
        .where(
            Employee.id_department == id_department.strip(),
            func.lower(func.trim(Employee.name_emp)) == name.lower(),
        )
    )
    candidates = result.scalars().all()

    if not candidates:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employé introuvable pour ce nom et ce département",
        )

    if occupation and occupation.strip():
        job = occupation.strip().upper()
        with_job = [
            e
            for e in candidates
            if e.occupation and e.occupation.strip().upper() == job
        ]
        if len(with_job) == 1:
            return with_job[0]
        if len(with_job) > 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Plusieurs employés correspondent — précisez le poste",
            )

    if len(candidates) == 1:
        return candidates[0]

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Plusieurs employés correspondent — précisez le poste",
    )
