from datetime import datetime

from passlib.context import CryptContext
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
from app.db_models import Department, Direction, Profile

from fastapi import APIRouter, HTTPException, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload
from typing import List

from app.auth.auth import create_access_token, hash_password
from app.auth.hr_access import require_hr_manager
from app.db_models import (
    Director,
    Employee,
    F001,
    HRManager,
    Participate,
    TrainingInvitation,
    TrainingManager,
    TrainingSuggestion,
)
from app.dependencies import get_db

from app.models.employeeMod import (
    DepartmentOut,
    DirectionOut,
    EmployeeAdminCreate,
    EmployeeAdminOut,
    EmployeeAdminUpdate,
    EmployeeOut,
    empBase,
    empCreate,
    empResponse,
    empUpdate,
    profile,
    prrr,
    veri_em,
    veri_mat,
)
 
router = APIRouter(prefix="/employee", tags=["Employee"])


async def resolve_role_emp(id_emp: str, session: AsyncSession) -> str:
    """Role from UML sub-types: hr_manager→4, training_manager→3, director→2, else participant→1."""
    if (
        await session.execute(select(HRManager.id_emp).where(HRManager.id_emp == id_emp))
    ).scalar_one_or_none():
        return "4"
    if (
        await session.execute(
            select(TrainingManager.id_emp).where(TrainingManager.id_emp == id_emp)
        )
    ).scalar_one_or_none():
        return "3"
    if (
        await session.execute(select(Director.id_emp).where(Director.id_emp == id_emp))
    ).scalar_one_or_none():
        return "2"
    return "1"


async def _employee_to_admin_out(emp: Employee, session: AsyncSession) -> EmployeeAdminOut:
    role_emp = await resolve_role_emp(emp.id_emp, session)
    superior = emp.superior
    dept = emp.department
    direction = emp.direction
    has_profile = (
        await session.execute(select(Profile.id_emp).where(Profile.id_emp == emp.id_emp))
    ).scalar_one_or_none() is not None
    return EmployeeAdminOut(
        id_emp=emp.id_emp,
        name_emp=emp.name_emp,
        occupation=emp.occupation,
        id_superior=emp.id_superior,
        superior_name=superior.name_emp if superior else None,
        id_department=emp.id_department,
        name_department=dept.name_department if dept else None,
        id_direction=emp.id_direction,
        name_direction=direction.name_direction if direction else None,
        role_emp=role_emp,
        has_profile=has_profile,
        created_at=emp.created_at,
    )


async def _validate_employee_fks(
    session: AsyncSession,
    id_department: str | None,
    id_direction: str | None,
    id_superior: str | None,
    exclude_emp: str | None = None,
) -> None:
    if id_department:
        dept = (
            await session.execute(
                select(Department.id_department).where(
                    Department.id_department == id_department
                )
            )
        ).scalar_one_or_none()
        if not dept:
            raise HTTPException(status_code=404, detail="Département introuvable")
    if id_direction:
        direction = (
            await session.execute(
                select(Direction.id_direction).where(
                    Direction.id_direction == id_direction
                )
            )
        ).scalar_one_or_none()
        if not direction:
            raise HTTPException(status_code=404, detail="Direction introuvable")
    if id_superior:
        if exclude_emp and id_superior == exclude_emp:
            raise HTTPException(
                status_code=400, detail="Un employé ne peut pas être son propre supérieur"
            )
        is_director = (
            await session.execute(
                select(Director.id_emp).where(Director.id_emp == id_superior)
            )
        ).scalar_one_or_none()
        if not is_director:
            raise HTTPException(
                status_code=400,
                detail="Le supérieur hiérarchique doit être un directeur",
            )


async def _assert_employee_deletable(id_emp: str, session: AsyncSession) -> None:
    if (
        await session.execute(
            select(Employee.id_emp).where(Employee.id_superior == id_emp)
        )
    ).scalar_one_or_none():
        raise HTTPException(
            status_code=409,
            detail="Cet employé est supérieur hiérarchique d'autres employés",
        )
    if (
        await session.execute(
            select(Participate.id_participation).where(
                (Participate.id_emp == id_emp) | (Participate.id_superior == id_emp)
            )
        )
    ).first():
        raise HTTPException(
            status_code=409,
            detail="Participations de formation liées à cet employé",
        )
    if (
        await session.execute(select(F001.id_f001).where(F001.id_emp == id_emp))
    ).first():
        raise HTTPException(status_code=409, detail="Formulaires F001 liés à cet employé")
    if (
        await session.execute(
            select(TrainingSuggestion.id_sugg).where(TrainingSuggestion.id_emp == id_emp)
        )
    ).first():
        raise HTTPException(
            status_code=409, detail="Suggestions de formation liées à cet employé"
        )
    if (
        await session.execute(
            select(TrainingInvitation.id_training_invitation).where(
                TrainingInvitation.id_emp == id_emp
            )
        )
    ).first():
        raise HTTPException(status_code=409, detail="Convocations liées à cet employé")
    for table, label in [
        (Director, "directeur"),
        (TrainingManager, "gestionnaire formation"),
        (HRManager, "chef RH"),
    ]:
        if (
            await session.execute(
                select(table.id_emp).where(table.id_emp == id_emp)  # type: ignore[attr-defined]
            )
        ).scalar_one_or_none():
            raise HTTPException(
                status_code=409,
                detail=f"Rôle métier ({label}) — retirez l'affectation avant suppression",
            )


@router.get(
    "/admin/list",
    response_model=List[EmployeeAdminOut],
    dependencies=[Depends(require_hr_manager)],
)
async def list_employees_admin(session: AsyncSession = Depends(get_db)):
    result = await session.execute(
        select(Employee).options(
            selectinload(Employee.department),
            selectinload(Employee.direction),
            selectinload(Employee.superior),
        )
    )
    employees = result.scalars().all()
    return [await _employee_to_admin_out(emp, session) for emp in employees]


@router.get(
    "/admin/directions",
    response_model=List[DirectionOut],
    dependencies=[Depends(require_hr_manager)],
)
async def list_directions_admin(session: AsyncSession = Depends(get_db)):
    result = await session.execute(select(Direction))
    return result.scalars().all()


@router.post(
    "/admin",
    response_model=EmployeeAdminOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_hr_manager)],
)
async def create_employee_admin(
    payload: EmployeeAdminCreate,
    session: AsyncSession = Depends(get_db),
):
    existing = (
        await session.execute(
            select(Employee.id_emp).where(Employee.id_emp == payload.id_emp.strip())
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail="Matricule déjà utilisé")

    await _validate_employee_fks(
        session,
        payload.id_department,
        payload.id_direction,
        payload.id_superior,
    )

    employee = Employee(
        id_emp=payload.id_emp.strip(),
        name_emp=payload.name_emp.strip(),
        occupation=payload.occupation,
        id_department=payload.id_department,
        id_direction=payload.id_direction,
        id_superior=payload.id_superior,
        created_at=datetime.utcnow(),
    )
    session.add(employee)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status_code=409, detail="Violation d'intégrité à la création")

    result = await session.execute(
        select(Employee)
        .options(
            selectinload(Employee.department),
            selectinload(Employee.direction),
            selectinload(Employee.superior),
        )
        .where(Employee.id_emp == employee.id_emp)
    )
    created = result.scalar_one()
    return await _employee_to_admin_out(created, session)


@router.patch(
    "/admin/{id_emp}",
    response_model=EmployeeAdminOut,
    dependencies=[Depends(require_hr_manager)],
)
async def update_employee_admin(
    id_emp: str,
    payload: EmployeeAdminUpdate,
    session: AsyncSession = Depends(get_db),
):
    result = await session.execute(
        select(Employee)
        .options(
            selectinload(Employee.department),
            selectinload(Employee.direction),
            selectinload(Employee.superior),
        )
        .where(Employee.id_emp == id_emp)
    )
    employee = result.scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Employé introuvable")

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return await _employee_to_admin_out(employee, session)

    new_dept = updates.get("id_department", employee.id_department)
    new_dir = updates.get("id_direction", employee.id_direction)
    new_sup = updates.get("id_superior", employee.id_superior)
    await _validate_employee_fks(session, new_dept, new_dir, new_sup, exclude_emp=id_emp)

    for field, value in updates.items():
        setattr(employee, field, value)

    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        raise HTTPException(status_code=409, detail="Violation d'intégrité à la mise à jour")

    await session.refresh(employee)
    result = await session.execute(
        select(Employee)
        .options(
            selectinload(Employee.department),
            selectinload(Employee.direction),
            selectinload(Employee.superior),
        )
        .where(Employee.id_emp == id_emp)
    )
    updated = result.scalar_one()
    return await _employee_to_admin_out(updated, session)


@router.delete(
    "/admin/{id_emp}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_hr_manager)],
)
async def delete_employee_admin(
    id_emp: str,
    session: AsyncSession = Depends(get_db),
):
    employee = (
        await session.execute(select(Employee).where(Employee.id_emp == id_emp))
    ).scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="Employé introuvable")

    await _assert_employee_deletable(id_emp, session)

    profile = (
        await session.execute(select(Profile).where(Profile.id_emp == id_emp))
    ).scalar_one_or_none()
    if profile:
        await session.delete(profile)

    await session.delete(employee)
    await session.commit()
    return None


@router.get("/info/{id_emp}",response_model=empBase)
async def get_empp(id_emp:str, session: AsyncSession = Depends(get_db)):
    employee = (await session.execute(select(Employee).where(Employee.id_emp == id_emp))).scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="NOT_FOUND")

    return employee

#ok




@router.get("/verify/{id_emp}",response_model=empBase)
async def get_emp_by_id(id_emp:str, session: AsyncSession = Depends(get_db)):
    employee = (await session.execute(select(Employee).where(Employee.id_emp == id_emp))).scalar_one_or_none()
    if not employee:
        raise HTTPException(status_code=404, detail="NOT_FOUND")

    profile = (await session.execute(select(Profile).where(Profile.id_emp == id_emp))).scalar_one_or_none()
    if profile:
        raise HTTPException(status_code=409, detail="ALREADY_HAS_ACCOUNT")

    role_emp = await resolve_role_emp(id_emp, session)
    return empBase(
        id_emp=employee.id_emp,
        name_emp=employee.name_emp,
        role_emp=role_emp,
    )

#ok
@router.get("/check-email/{email}",response_model=bool)
async def check_mail(email: str, session: AsyncSession = Depends(get_db)):
    employee = (await session.execute(select(Profile.id_emp).where(Profile.email_emp == email))).scalar_one_or_none()
    return employee is not None


@router.post("/login", response_model=empResponse)
async def logIN(payload: profile, session: AsyncSession = Depends(get_db)):
    # 1. Look for the user by email ONLY
    result = await session.execute(select(Profile).where(Profile.email_emp == payload.email_emp))
    user = result.scalar_one_or_none()

    # 2. Check if user exists AND verify the password using verify()
    # verify() takes (plain_password, hashed_password_from_db)
    if not user or not pwd_context.verify(payload.password, user.password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, 
            detail="Veuillez verifiez vos données!"
        )

    role_emp = await resolve_role_emp(user.id_emp, session)
    if user.role_emp != role_emp:
        user.role_emp = role_emp
        await session.commit()

    # 3. Success! Generate token
    r = jwt_token(user.id_emp, role_emp, user.email_emp)
    return r


#ba3d bech norbot b keycloak
@router.post("/",response_model=empResponse,status_code=status.HTTP_201_CREATED)
async def create_profile(payload: empCreate,session: AsyncSession = Depends(get_db)):
    """
    1. Reject duplicate e-mails (409).
    2. Hash the password before storing — never persist plaintext.
    3. Persist the new employee row.
    4. Sign a JWT containing id_emp + role, valid for 1 hour.
    5. Return the token alongside the public employee fields.
    """

    result = await session.execute(select(Profile).where(Profile.email_emp == payload.email_emp))
    if result.scalar_one_or_none() is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT,detail="An account with this e-mail already exists.")

    role_emp = await resolve_role_emp(payload.id_emp, session)

    # Create Profile
    new_profile = Profile(
        id_emp=payload.id_emp,
        email_emp=payload.email_emp,
        password=hash_password(payload.password),
        role_emp=role_emp,
    )
    session.add(new_profile)

    try:
        await session.commit()
    except IntegrityError as err:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Profile déjà existante ou violation d'intégrité")

    r=jwt_token(new_profile.id_emp,new_profile.role_emp,new_profile.email_emp)
    
    return r

#@router.patch("/{id_emp}", response_model=empResponse)
#async def update_user(id_emp: str, payload: empUpdate,session: AsyncSession = Depends(get_db)):
   # """Partially update a user."""
  #  employee = (await session.execute(select(Employee).where(Employee.id_emp == id_emp))).scalar_one_or_none()
  #  if not employee:
  #      raise HTTPException(status_code=404, detail="User not found")
    

   # updates = payload.model_dump(exclude_unset=True)
   # for field, value in updates.items():
   #     setattr(employee, field, value)   # user.name = "Bob", user.email = "..." etc.

   # await session.commit()
   # await session.refresh(employee)
    
   # r=jwt_token(employee.id_emp,employee.profile.role_emp,employee.profile.email_emp)
  #  return r


def jwt_token(id_emp,role_emp,email_emp):

    token = create_access_token(
        data={"id": str(id_emp), "role": role_emp, "email": email_emp}
    )

    # ── 5. Return 
    return empResponse(
        id_emp       = id_emp,
        email_emp    = email_emp,
        role_emp     = role_emp,
        access_token = token,
        token_type   = "bearer",
    )


@router.get("/departments", response_model=List[DepartmentOut])
async def get_departments(session: AsyncSession = Depends(get_db)):
    result = await session.execute(select(Department))
    return result.scalars().all()


# ── GET /employee/employees/{department_id} ────────────────────────────────────

@router.get("/get_employees/{department_id}", response_model=List[EmployeeOut])
async def get_employees(department_id: str, session: AsyncSession = Depends(get_db)):
    result = await session.execute(
        select(Employee).where(Employee.id_department == department_id))
    return result.scalars().all()

@router.get("/get_directors", response_model=List[prrr])
async def get_directors(session: AsyncSession = Depends(get_db)):
    result = await session.execute(select(Profile.id_emp,Profile.email_emp).where(Profile.role_emp == "2"))
    items = result.mappings().all()
    return [prrr(id_emp=item.id_emp, email_emp=item.email_emp) for item in items]