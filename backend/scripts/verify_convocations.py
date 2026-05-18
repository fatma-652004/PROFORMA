"""Thin wrapper — prefer: pytest tests/test_convocations.py -v"""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    env = {**os.environ, "TEST_API_URL": os.environ.get("TEST_API_URL", "http://127.0.0.1:8000")}
    py = ROOT / ".venv" / "Scripts" / "python.exe"
    if not py.is_file():
        py = Path(sys.executable)
    r = subprocess.run(
        [str(py), "-m", "pytest", "tests/test_convocations.py", "-v", "--tb=short"],
        cwd=ROOT,
        env=env,
    )
    return r.returncode


if __name__ == "__main__":
    raise SystemExit(main())
