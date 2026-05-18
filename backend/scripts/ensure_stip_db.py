"""Create STIP database if it does not exist."""
import asyncio
import os
from pathlib import Path
from urllib.parse import urlparse

import asyncpg
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

_default = "postgresql+asyncpg://postgres:mohamed@localhost:5432/STIP"
_parsed = urlparse(os.getenv("DATABASE_URL", _default).replace("+asyncpg", ""))
PORT = _parsed.port or 5432
PASSWORD = _parsed.password or "mohamed"
USER = _parsed.username or "postgres"
HOST = _parsed.hostname or "localhost"


async def main() -> None:
    conn = await asyncpg.connect(
        user=USER,
        password=PASSWORD,
        host=HOST,
        port=PORT,
        database="postgres",
    )
    exists = await conn.fetchval(
        "SELECT 1 FROM pg_database WHERE datname = 'STIP'"
    )
    if not exists:
        await conn.execute('CREATE DATABASE "STIP"')
        print("Created STIP database")
    else:
        print("STIP database already exists")
    await conn.close()

    test = await asyncpg.connect(
        user=USER,
        password=PASSWORD,
        host=HOST,
        port=PORT,
        database="STIP",
    )
    await test.close()
    print("Connection to STIP OK")


if __name__ == "__main__":
    asyncio.run(main())
