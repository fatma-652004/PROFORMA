"""Emit JWT tokens for Playwright E2E (stdout JSON)."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.routes.employee import jwt_token  # noqa: E402

USERS = {
    "1": ("111111", "1", "test11@gmail.com"),
    "2": ("222222", "2", "test22@gmail.com"),
    "3": ("333333", "3", "test33@gmail.com"),
    "4": ("444444", "4", "test44@gmail.com"),
}

tokens = {}
for role, (id_emp, role_emp, email) in USERS.items():
    tokens[role] = jwt_token(id_emp, role_emp, email).access_token

print(json.dumps(tokens))
