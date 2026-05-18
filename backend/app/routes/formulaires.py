import csv
import io

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.dependencies import CurrentUser, get_current_user, get_db
from app.db_models import F001, F004, F008, Employee, Participate
from app.models.f1Mod import F1_STATUS_ACCEPTED_RH, F1_STATUS_REJECTED_RH

router = APIRouter(prefix="/formulaires", tags=["formulaires"])


def _require_chef_rh(user: CurrentUser) -> None:
    if user.role != "4":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Accès réservé au chef RH",
        )


def _f001_management_status(f1: F001) -> str:
    if f1.f1_status == F1_STATUS_ACCEPTED_RH:
        return "accepted"
    if f1.f1_status == F1_STATUS_REJECTED_RH:
        return "rejected"
    return "pending"


async def _collect_all_forms(session: AsyncSession) -> list[dict]:
    forms: list[dict] = []

    f1_records = (
        await session.execute(
            select(F001)
            .where(F001.treated == True)
            .options(
                selectinload(F001.employee).selectinload(Employee.department),
            )
        )
    ).scalars().all()

    for f1 in f1_records:
        emp = f1.employee
        dept = emp.department if emp else None
        forms.append(
            {
                "id": f1.id_f001,
                "formType": "F001",
                "matricule": f1.id_emp,
                "employeeName": emp.name_emp if emp else "",
                "departement": dept.name_department if dept else "",
                "submissionDate": str(f1.year) if f1.year else "",
                "status": _f001_management_status(f1),
            }
        )

    f4_records = (
        await session.execute(
            select(F004)
            .where(F004.status2 == 1)
            .options(
                selectinload(F004.participate)
                .selectinload(Participate.employee)
                .selectinload(Employee.department),
                selectinload(F004.participate).selectinload(Participate.action),
            )
        )
    ).scalars().all()

    for f4 in f4_records:
        part = f4.participate
        emp = part.employee if part else None
        dept = emp.department if emp else None
        forms.append(
            {
                "id": f4.id_f004,
                "formType": "F004",
                "matricule": emp.id_emp if emp else "",
                "employeeName": emp.name_emp if emp else "",
                "departement": dept.name_department if dept else "",
                "submissionDate": f4.created_at.isoformat() if f4.created_at else "",
                "status": "accepted" if f4.status2 == 1 else "pending",
            }
        )

    f8_records = (
        await session.execute(
            select(F008)
            .where(F008.status == 1)
            .options(
                selectinload(F008.participate)
                .selectinload(Participate.employee)
                .selectinload(Employee.department),
                selectinload(F008.participate).selectinload(Participate.action),
            )
        )
    ).scalars().all()

    for f8 in f8_records:
        part = f8.participate
        emp = part.employee if part else None
        dept = emp.department if emp else None
        forms.append(
            {
                "id": f8.id_f008,
                "formType": "F008",
                "matricule": emp.id_emp if emp else "",
                "employeeName": emp.name_emp if emp else "",
                "departement": dept.name_department if dept else "",
                "submissionDate": f8.created_at.isoformat() if f8.created_at else "",
                "status": "accepted" if f8.status == 1 else "pending",
            }
        )

    return forms


@router.get("/")
async def get_all_forms(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    _require_chef_rh(user)
    return await _collect_all_forms(session)


@router.get("/export_csv")
async def export_forms_csv(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    _require_chef_rh(user)
    all_forms = await _collect_all_forms(session)

    output = io.StringIO()
    if all_forms:
        fieldnames = list(all_forms[0].keys())
        writer = csv.DictWriter(output, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(all_forms)

    output.seek(0)
    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=formulaires_export.csv"},
    )
