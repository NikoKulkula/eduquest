"""
Applies the SQL files in src/DB/migrations when the API starts.

Each file runs once, in file-name order, inside a transaction, and is then recorded in
schema_migrations. A PostgreSQL advisory lock makes sure two API processes starting at the
same time don't run the same file twice.

Every migration is written so that running it again does no harm. That keeps databases
created from courseplan_schema.sql (which already has the changes) and databases that
ran some migrations by hand before this runner existed working: their files simply run
once more and get recorded.
"""
import asyncio
import logging
from pathlib import Path

import asyncpg

from DB.connect import get_db_params

logger = logging.getLogger(__name__)

MIGRATIONS_DIR = Path(__file__).resolve().parent.parent / 'DB' / 'migrations'
# Any fixed number works; it only has to be the same in every process
LOCK_ID = 4_206_660_001
CONNECT_ATTEMPTS = 30
CONNECT_DELAY_SECONDS = 2.0


class MigrationError(RuntimeError):
    pass


def migration_files(directory: Path = MIGRATIONS_DIR) -> list[Path]:
    return sorted(directory.glob('*.sql'), key=lambda p: p.name)


async def apply_migrations(conn, directory: Path = MIGRATIONS_DIR) -> list[str]:
    """Runs the files not yet in schema_migrations. Returns the names it applied."""
    await conn.execute('SELECT pg_advisory_lock($1)', LOCK_ID)
    try:
        await conn.execute(
            'CREATE TABLE IF NOT EXISTS schema_migrations ('
            ' name TEXT PRIMARY KEY,'
            ' applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP)'
        )
        done = {row['name'] for row in await conn.fetch('SELECT name FROM schema_migrations')}
        applied = []
        for path in migration_files(directory):
            if path.name in done:
                continue
            try:
                async with conn.transaction():
                    await conn.execute(path.read_text(encoding='utf-8'))
                    await conn.execute('INSERT INTO schema_migrations (name) VALUES ($1)', path.name)
            except asyncpg.PostgresError as e:
                # The SQL error names the failing statement, not data, so it is safe to log
                raise MigrationError(f'Migration {path.name} failed: {e}') from e
            logger.info('Applied database migration %s', path.name)
            applied.append(path.name)
        return applied
    finally:
        await conn.execute('SELECT pg_advisory_unlock($1)', LOCK_ID)


async def migrate_on_startup(connect=None, attempts: int = CONNECT_ATTEMPTS,
                             delay: float = CONNECT_DELAY_SECONDS, sleep=asyncio.sleep) -> list[str]:
    """Waits for the database (it may still be starting), then applies the migrations."""
    connect = connect or (lambda: asyncpg.connect(**get_db_params()))
    for attempt in range(1, attempts + 1):
        try:
            conn = await connect()
            break
        except (OSError, asyncpg.CannotConnectNowError, asyncpg.PostgresConnectionError) as e:
            if attempt == attempts:
                raise MigrationError(f'Database not reachable after {attempts} attempts') from e
            logger.info('Database not ready yet (attempt %d/%d)', attempt, attempts)
            await sleep(delay)
    try:
        applied = await apply_migrations(conn)
    finally:
        await conn.close()
    if applied:
        logger.info('Database migrations applied: %s', ', '.join(applied))
    else:
        logger.info('Database schema is up to date')
    return applied
