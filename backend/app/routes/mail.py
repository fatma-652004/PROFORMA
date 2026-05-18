import os
from collections import defaultdict
from datetime import date
from dateutil.relativedelta import relativedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import and_, or_, select

from app.db_models import Participate, Profile, Action, F004, F008, F001
from app.dependencies import (
    CurrentUser,
    get_current_user,
    get_db,
    require_management_role,
    require_self_or_management,
)

router = APIRouter(prefix="/getMailR", tags=["getMailR"])


# ───────────────────────────────────────────────────────────────
# UTILITY — F004 / F008 Priority calculator
# Based on how many days have passed since the action ended.
# ───────────────────────────────────────────────────────────────

def compute_priority(end_date: date) -> str:
    """
    Priority for F004 and F008 reminders.
    Measures how long the form has been left unfilled (delay since action ended).

      - 1 to 3 days  → "normal"
      - 4 to 10 days → "high"
      - more than 10 → "urgent"
    """
    delay = (date.today() - end_date).days

    if delay <= 3:
        return "normal"
    elif delay <= 10:
        return "high"
    else:
        return "urgent"


# ───────────────────────────────────────────────────────────────
# UTILITY — F001 Priority calculator
# Based on how many days are LEFT before the Dec 30 deadline.
# ───────────────────────────────────────────────────────────────

def compute_f001_priority() -> str:
    """
    Priority for F001 reminders.
    Measures urgency by how many days remain until December 30 of the current year.

      - 20 or more days left → "normal"
      - 10 to 19 days left   → "high"
      - fewer than 10 days   → "urgent"

    Note: this function is only ever called when we are inside the Nov 20 – Dec 30
    window, so days_remaining will always be between 0 and 40.
    """
    today        = date.today()
    deadline     = date(today.year, 12, 30)
    days_remaining = (deadline - today).days

    if days_remaining >= 20:
        return "normal"
    elif days_remaining >= 10:
        return "high"
    else:
        return "urgent"


# ───────────────────────────────────────────────────────────────
# UTILITY — F001 seasonal window check
# ───────────────────────────────────────────────────────────────

def is_f001_season() -> bool:
    """
    Returns True if today falls within the F001 reminder window:
    November 20 to December 30 (inclusive), checked every year.

    Outside this window, F001 reminders are never sent.
    """
    today = date.today()
    window_start = date(today.year, 11, 20)
    window_end   = date(today.year, 12, 30)
    return window_start <= today <= window_end


def is_f001_reminders_enabled() -> bool:
    """Production: Nov 20–Dec 30 only. Set F001_REMINDERS_ALWAYS=true in .env for local testing."""
    flag = os.getenv("F001_REMINDERS_ALWAYS", "").strip().lower()
    if flag in ("1", "true", "yes"):
        return True
    return is_f001_season()


def is_f008_skip_grace_period() -> bool:
    """Set F008_SKIP_GRACE_PERIOD=true in .env to show F008 rappels before the 1-month delay."""
    flag = os.getenv("F008_SKIP_GRACE_PERIOD", "").strip().lower()
    return flag in ("1", "true", "yes")


def is_f008_reminders_eligible(end_date: date, one_month_ago: date) -> bool:
    """F008 rappels for superiors: training ended, and either >1 month ago or dev bypass."""
    if is_f008_skip_grace_period():
        return True
    return end_date < one_month_ago


def rappels_info_payload() -> dict:
    return {
        "f001_in_season": is_f001_season(),
        "f001_reminders_enabled": is_f001_reminders_enabled(),
        "f001_season_label": "20 novembre – 30 décembre",
        "f008_filled_by": "superior",
        "f008_skip_grace_period": is_f008_skip_grace_period(),
    }


def employee_mail_payload(profile: dict, reminders: list) -> dict:
    return {
        "email_emp": profile["email_emp"],
        "reminders": reminders,
        "info": rappels_info_payload(),
    }


# ───────────────────────────────────────────────────────────────
# UTILITY — Single Reminder builder
# Kept separate so it can be reused for any form type.
# ───────────────────────────────────────────────────────────────

def build_reminder(form: dict, form_code: str) -> dict:
    """
    Constructs a single Reminder object.

    Args:
      form      : dict with keys: id_form, action_theme, action_desc, end_date
                  (for F001: action_theme and action_desc are fixed labels,
                   end_date is Dec 30 of current year)
      form_code : "F004", "F008", or "F001"

    Returns:
      {
        id_form, formCode, training_title, training_description,
        dueDate, priority, status
      }
    """
    return {
        "id_form":              form["id_form"],
        "formCode":             form_code,
        "training_title":       form["action_theme"],
        "training_description": form["action_desc"],
        "dueDate":              str(form["end_date"]),
        "priority":             form["priority"],   # pre-computed per form type
        "status":               "pending",
    }


# ───────────────────────────────────────────────────────────────
# DB LAYER — Fetches pending F004 and F008 forms for a list of employees
# ───────────────────────────────────────────────────────────────

async def fetch_forms_for_employees(
    session: AsyncSession,
    emp_ids: list,
) -> tuple[dict, defaultdict, defaultdict, defaultdict]:
    """
    Fetches all pending F004 and F008 forms for the given employee IDs,
    grouped by the person responsible for filling each part.

    F004 has TWO parts filled by two different people:
    ┌──────────────────────────────────────────────────────────────────────────┐
    │ status1 = 0              → Remind the PARTICIPANT (Participate.id_emp)  │
    │ status1 = 1, status2 = 0 → Remind the SUPERIOR (Participate.id_superior)│
    └──────────────────────────────────────────────────────────────────────────┘

    F008: superior only (id_superior), if status=0 and action ended > 1 month ago.

    Returns:
      participation_meta       : { id_participation → { id_emp, id_superior, ... } }
      f004_s0_by_participant   : { id_emp      → [form dicts] }
      f004_s1s2_by_superior    : { id_superior → [form dicts] }
      f008_s0_by_superior      : { id_superior → [form dicts] }
    """
    today         = date.today()
    one_month_ago = today - relativedelta(months=1)

    # ── Step 1: Get all past-action participations for these employees ──
    stmt = (
        select(
            Participate.id_emp,
            Participate.id_superior,
            Participate.id_participation,
            Action.action_theme,
            Action.action_desc,
            Action.end_date,
        )
        .join(Action, Action.id_action == Participate.id_action)
        .where(
            and_(
                Action.end_date < today,
                or_(
                    Participate.id_emp.in_(emp_ids),
                    Participate.id_superior.in_(emp_ids),
                ),
            )
        )
    )
    participations = (await session.execute(stmt)).mappings().all()

    if not participations:
        return {}, defaultdict(list), defaultdict(list), defaultdict(list)

    # ── Step 2: Build participation lookup map ──
    participation_ids  = list({r["id_participation"] for r in participations})
    participation_meta = {
        r["id_participation"]: {
            "id_emp":       r["id_emp"],
            "id_superior":  r["id_superior"],
            "action_theme": r["action_theme"],
            "action_desc":  r["action_desc"],
            "end_date":     r["end_date"],
        }
        for r in participations
    }

    # ── Step 3: Bulk-fetch all three form types ──

    # F004 status1 = 0 → participant hasn't filled their response
    f004_s0_rows = (await session.execute(
        select(F004.id_f004, F004.id_participation)
        .where(and_(
            F004.id_participation.in_(participation_ids),
            F004.status1 == 0,
        ))
    )).mappings().all()

    # F004 status1 = 1, status2 = 0 → participant done, superior hasn't responded
    f004_s1s2_rows = (await session.execute(
        select(F004.id_f004, F004.id_participation)
        .where(and_(
            F004.id_participation.in_(participation_ids),
            F004.status1 == 1,
            F004.status2 == 0,
        ))
    )).mappings().all()

    # F008 status = 0 → impact evaluation not submitted (filled by superior)
    f008_s0_rows = (await session.execute(
        select(F008.id_f008, F008.id_participation)
        .where(and_(
            F008.id_participation.in_(participation_ids),
            F008.status == 0,
        ))
    )).mappings().all()

    # ── Step 4: Group by responsible person ──

    f004_s0_by_participant = defaultdict(list)
    f004_s1s2_by_superior  = defaultdict(list)
    f008_s0_by_superior    = defaultdict(list)

    for f in f004_s0_rows:
        meta = participation_meta[f["id_participation"]]
        f004_s0_by_participant[meta["id_emp"]].append({
            "id_form":      str(f["id_f004"]),
            "action_theme": meta["action_theme"],
            "action_desc":  meta["action_desc"],
            "end_date":     meta["end_date"],
            "priority":     compute_priority(meta["end_date"]),
        })

    for f in f004_s1s2_rows:
        meta = participation_meta[f["id_participation"]]
        # Route to SUPERIOR: they need to fill the Superior Response part
        f004_s1s2_by_superior[meta["id_superior"]].append({
            "id_form":      str(f["id_f004"]),
            "action_theme": meta["action_theme"],
            "action_desc":  meta["action_desc"],
            "end_date":     meta["end_date"],
            "priority":     compute_priority(meta["end_date"]),
        })

    for f in f008_s0_rows:
        meta = participation_meta[f["id_participation"]]
        # F008: route to superior (directeur); grace period unless dev bypass
        if is_f008_reminders_eligible(meta["end_date"], one_month_ago) and meta["id_superior"]:
            f008_s0_by_superior[meta["id_superior"]].append({
                "id_form":      str(f["id_f008"]),
                "action_theme": meta["action_theme"],
                "action_desc":  (
                    f"{meta['action_desc']} — "
                    "à compléter par le supérieur hiérarchique (évaluation d'impact)."
                ),
                "end_date":     meta["end_date"],
                "priority":     compute_priority(meta["end_date"]),
            })

    return (
        participation_meta,
        f004_s0_by_participant,
        f004_s1s2_by_superior,
        f008_s0_by_superior,
    )


# ───────────────────────────────────────────────────────────────
# DB LAYER — Fetches pending F001 forms for a list of employees
#
# This mirrors the query inside get_f1_R (routes/f001.py) but:
#   - filtered to specific emp_ids instead of fetching all
#   - returns data shaped for build_mail_list, not the f1Response model
#
# We do NOT call get_f1_R directly because route handlers depend on
# FastAPI's dependency injection (Depends) and cannot be called as
# plain functions. Replicating the query here is the correct approach.
# ───────────────────────────────────────────────────────────────

async def fetch_f001_for_employees(
    session: AsyncSession,
    emp_ids: list,
) -> defaultdict:
    """
    Fetches all untreated F001 forms for the given employee IDs.

    F001 context:
      - Filled by DIRECTORS (role != "1") to suggest training for their employees
      - Only relevant between November 20 and December 30 (checked by caller)
      - No action/training linked — uses fixed labels
      - Priority is based on days remaining until Dec 30

    Returns:
      f001_by_emp : { id_emp → [form dicts] }
    """
    today    = date.today()
    deadline = date(today.year, 12, 30)

    # Same query as get_f1_R in routes/f001.py, but scoped to our employee list
    f001_rows = (await session.execute(
        select(F001.id_f001, F001.id_emp)
        .where(
            and_(
                F001.treated == False,          # only untreated forms
                F001.id_emp.in_(emp_ids),        # only for our employees
            )
        )
    )).mappings().all()

    f001_by_emp = defaultdict(list)

    for f in f001_rows:
        f001_by_emp[f["id_emp"]].append({
            "id_form": str(f["id_f001"]),
            # Fixed labels — F001 has no linked action or training
            "action_theme": "Annual Training Suggestion Form",
            "action_desc":  "Please submit your training suggestions for your employees for the upcoming year before December 30.",
            "end_date":     deadline,            # deadline is always Dec 30
            "priority":     compute_f001_priority(),
        })

    return f001_by_emp


# ───────────────────────────────────────────────────────────────
# BUILDER — Assembles the final per-employee mail list
# ───────────────────────────────────────────────────────────────

def build_mail_list(
    profiles: list,
    f004_s0_by_participant: defaultdict,
    f004_s1s2_by_superior: defaultdict,
    f008_s0_by_superior: defaultdict,
    f001_by_emp: defaultdict,
) -> list:
    """
    For each employee, merges all their pending reminders across all form types
    into a single { email_emp, reminders } entry.

    Per-employee reminder sources:
      As PARTICIPANT → F004 (status1=0)
      As SUPERIOR    → F004 (status1=1, status2=0) + F008 (if >1 month after training end)
      As DIRECTOR    → F001 (only role != "1", when F001 reminders enabled)

    Only employees with at least one reminder are included in the output.
    """
    mail_list = []

    for profile in profiles:
        eid      = profile["id_emp"]
        role     = profile["role_emp"]
        reminders = []

        # ── As a PARTICIPANT: F004 not started ──
        for form in f004_s0_by_participant[eid]:
            reminders.append(build_reminder(form, "F004"))

        # ── As a SUPERIOR: F004 awaiting their signature ──
        for form in f004_s1s2_by_superior[eid]:
            reminders.append(build_reminder(form, "F004"))

        # ── As a SUPERIOR: F008 impact evaluation (>1 month after training end) ──
        for form in f008_s0_by_superior[eid]:
            reminders.append(build_reminder(form, "F008"))

        # ── As a DIRECTOR: F001 training suggestions not submitted yet ──
        # Only applies to non-role-1 employees, and only during Nov 20 – Dec 30.
        # f001_by_emp is an empty defaultdict when outside the season,
        # so this loop simply never executes in that case — no extra check needed.
        if role != "1":
            for form in f001_by_emp[eid]:
                reminders.append(build_reminder(form, "F001"))

        if reminders:
            mail_list.append({
                "email_emp": profile["email_emp"],
                "reminders": reminders,
            })

    return mail_list


# ───────────────────────────────────────────────────────────────
# ROUTE — GET /getMailR/   (all employees)
# ───────────────────────────────────────────────────────────────

@router.get("/", status_code=status.HTTP_200_OK)
async def getMails(
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_management_role(user)
    """
    Returns pending form reminders for ALL employees.

    F001 reminders are included automatically if today is between
    November 20 and December 30. Outside that window they are silently skipped.
    """
    profiles = (await session.execute(
        select(Profile.id_emp, Profile.role_emp, Profile.email_emp)
    )).mappings().all()

    if not profiles:
        return []

    emp_ids = [p["id_emp"] for p in profiles]

    # Fetch F004 and F008 forms (always)
    _, f004_s0, f004_s1s2, f008_sup = await fetch_forms_for_employees(
        session, emp_ids
    )

    f001 = (
        await fetch_f001_for_employees(session, emp_ids)
        if is_f001_reminders_enabled()
        else defaultdict(list)
    )

    return build_mail_list(profiles, f004_s0, f004_s1s2, f008_sup, f001)


# ───────────────────────────────────────────────────────────────
# ROUTE — GET /getMailR/{emp_id}   (single employee)
# ───────────────────────────────────────────────────────────────

@router.get("/info/rappels", status_code=status.HTTP_200_OK)
async def get_rappels_info(user: CurrentUser = Depends(get_current_user)):
    """Seasonal / dev flags for the Rappels UI (F001 window, etc.)."""
    return rappels_info_payload()


@router.get("/{emp_id}", status_code=status.HTTP_200_OK)
async def getMailForEmployee(
    emp_id: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    require_self_or_management(emp_id, user)
    """
    Returns pending form reminders for a single employee.

    The employee can appear as a participant, a superior, and/or a director —
    all roles are checked and merged into one reminders list.

    F001 reminders are included only if today is within the Nov 20 – Dec 30 window
    and the employee's role is not "1".
    """
    profile = (await session.execute(
        select(Profile.id_emp, Profile.role_emp, Profile.email_emp)
        .where(Profile.id_emp == emp_id)
    )).mappings().one_or_none()

    if not profile:
        return []

    # Reuse the same DB functions with a single-item list
    _, f004_s0, f004_s1s2, f008_sup = await fetch_forms_for_employees(
        session, [emp_id]
    )

    f001 = (
        await fetch_f001_for_employees(session, [emp_id])
        if is_f001_reminders_enabled()
        else defaultdict(list)
    )

    mail_list = build_mail_list(
        [profile], f004_s0, f004_s1s2, f008_sup, f001
    )
    if mail_list:
        entry = mail_list[0]
        return employee_mail_payload(profile, entry["reminders"])
    return employee_mail_payload(profile, [])


@router.get("/get_reminder/{emp_id}", status_code=status.HTTP_200_OK)
async def getMailForEmployeeAlias(
    emp_id: str,
    session: AsyncSession = Depends(get_db),
    user: CurrentUser = Depends(get_current_user),
):
    return await getMailForEmployee(emp_id, session, user)