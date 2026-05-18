"""n8n automation routes (API key only — not used by the React app)."""
from __future__ import annotations

import uuid
from collections import defaultdict
from datetime import date
from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth.n8n_access import require_n8n_api_key
from app.db_models import F001, Profile
from app.dependencies import get_db
from app.routes.f001 import DEFAULT_NATUTE
from app.routes.mail import (
    build_mail_list,
    fetch_f001_for_employees,
    fetch_forms_for_employees,
    is_f001_reminders_enabled,
)

router = APIRouter(
    prefix="/internal/n8n",
    tags=["n8n-automation"],
    dependencies=[Depends(require_n8n_api_key)],
)


async def _list_director_ids(session: AsyncSession) -> list[str]:
    rows = (
        await session.execute(
            select(Profile.id_emp).where(Profile.role_emp == "2")
        )
    ).scalars().all()
    return list(rows)


async def _has_f001_for_year(session: AsyncSession, id_emp: str, year: int) -> bool:
    existing = (
        await session.execute(
            select(F001.id_f001).where(F001.id_emp == id_emp, F001.year == year).limit(1)
        )
    ).scalar_one_or_none()
    return existing is not None


async def _create_f001_for_director(session: AsyncSession, id_emp: str) -> F001:
    f001 = F001(
        id_f001=str(uuid.uuid4()),
        id_emp=id_emp,
        treated=False,
        year=date.today().year,
        natute=DEFAULT_NATUTE,
    )
    session.add(f001)
    await session.commit()
    await session.refresh(f001)
    return f001


async def _collect_reminders_export(session: AsyncSession) -> list[dict[str, Any]]:
    profiles = (
        await session.execute(
            select(Profile.id_emp, Profile.role_emp, Profile.email_emp)
        )
    ).mappings().all()

    if not profiles:
        return []

    emp_ids = [p["id_emp"] for p in profiles]
    _, f004_s0, f004_s1s2, f008_sup = await fetch_forms_for_employees(session, emp_ids)
    f001 = (
        await fetch_f001_for_employees(session, emp_ids)
        if is_f001_reminders_enabled()
        else defaultdict(list)
    )
    return build_mail_list(profiles, f004_s0, f004_s1s2, f008_sup, f001)


@router.post("/f001/bootstrap")
async def bootstrap_f001_forms(session: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    year = date.today().year
    director_ids = await _list_director_ids(session)
    created = 0
    skipped = 0
    details: list[dict[str, Any]] = []

    for id_emp in director_ids:
        if await _has_f001_for_year(session, id_emp, year):
            skipped += 1
            details.append({"id_emp": id_emp, "status": "skipped", "reason": "already_exists"})
            continue
        try:
            f001 = await _create_f001_for_director(session, id_emp)
            created += 1
            details.append(
                {"id_emp": id_emp, "status": "created", "id_f001": f001.id_f001}
            )
        except IntegrityError:
            await session.rollback()
            skipped += 1
            details.append({"id_emp": id_emp, "status": "skipped", "reason": "integrity_error"})

    return {"created": created, "skipped": skipped, "year": year, "details": details}


@router.get("/reminders/export")
async def export_reminders(session: AsyncSession = Depends(get_db)) -> dict[str, Any]:
    """n8n-friendly: always a JSON object so HTTP nodes emit 1 item (not 0 when empty)."""
    employees = await _collect_reminders_export(session)
    return {"employees": employees, "count": len(employees)}