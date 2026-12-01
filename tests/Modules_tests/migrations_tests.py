"""Migration runner tests with a fake connection: no database needed."""
import asyncio

import asyncpg
import pytest

from modules import migrations
from modules.migrations import MigrationError, apply_migrations, migrate_on_startup


class FakeTransaction:
    def __init__(self, conn):
        self.conn = conn

    async def __aenter__(self):
        self.conn.pending = []

    async def __aexit__(self, exc_type, exc, tb):
        if exc_type is None:
            self.conn.recorded += self.conn.pending
            self.conn.ran += self.conn.pending_sql
        self.conn.pending, self.conn.pending_sql = [], []
        return False


class FakeConnection:
    def __init__(self, recorded=(), fail_on=None):
        self.recorded = list(recorded)   # names in schema_migrations
        self.ran = []                    # SQL committed by migrations
        self.pending, self.pending_sql = [], []
        self.fail_on = fail_on
        self.locked = False
        self.closed = False

    async def execute(self, sql, *args):
        if sql.startswith('SELECT pg_advisory_lock'):
            self.locked = True
        elif sql.startswith('SELECT pg_advisory_unlock'):
            self.locked = False
        elif sql.startswith('INSERT INTO schema_migrations'):
            self.pending.append(args[0])
        elif not sql.startswith('CREATE TABLE IF NOT EXISTS schema_migrations'):
            assert self.locked, 'migrations must run while holding the lock'
            if self.fail_on and self.fail_on in sql:
                raise asyncpg.PostgresSyntaxError('syntax error at or near "OOPS"')
            self.pending_sql.append(sql)

    async def fetch(self, sql):
        return [{'name': n} for n in self.recorded]

    def transaction(self):
        return FakeTransaction(self)

    async def close(self):
        self.closed = True


@pytest.fixture
def migration_dir(tmp_path):
    for name, sql in [('002_b.sql', 'CREATE TABLE b ();'), ('001_a.sql', 'CREATE TABLE a ();'),
                      ('010_c.sql', 'CREATE TABLE c ();'), ('notes.txt', 'not sql')]:
        (tmp_path / name).write_text(sql, encoding='utf-8')
    return tmp_path


def run(coro):
    return asyncio.run(coro)


def test_applies_pending_files_in_name_order(migration_dir):
    conn = FakeConnection()
    assert run(apply_migrations(conn, migration_dir)) == ['001_a.sql', '002_b.sql', '010_c.sql']
    assert conn.ran == ['CREATE TABLE a ();', 'CREATE TABLE b ();', 'CREATE TABLE c ();']
    assert conn.recorded == ['001_a.sql', '002_b.sql', '010_c.sql']
    assert not conn.locked


def test_skips_recorded_files(migration_dir):
    conn = FakeConnection(recorded=['001_a.sql', '002_b.sql'])
    assert run(apply_migrations(conn, migration_dir)) == ['010_c.sql']
    assert run(apply_migrations(conn, migration_dir)) == []


def test_failed_migration_is_not_recorded_and_stops(migration_dir):
    conn = FakeConnection(fail_on='TABLE b')
    with pytest.raises(MigrationError, match='002_b.sql'):
        run(apply_migrations(conn, migration_dir))
    assert conn.recorded == ['001_a.sql']        # 001 committed, 002 rolled back, 010 never ran
    assert not conn.locked                       # the lock is released on failure too


def test_waits_for_the_database_then_closes():
    conn, calls, slept = FakeConnection(), [], []

    async def connect():
        calls.append(1)
        if len(calls) < 3:
            raise ConnectionRefusedError()
        return conn

    async def sleep(seconds):
        slept.append(seconds)

    applied = run(migrate_on_startup(connect, attempts=5, delay=0.1, sleep=sleep))
    assert len(calls) == 3 and slept == [0.1, 0.1]
    assert conn.closed
    # Runs the project's real migrations against the fake connection
    assert applied == [p.name for p in migrations.migration_files()]
    assert applied[0].startswith('001_')


def test_gives_up_when_the_database_never_comes_up():
    async def connect():
        raise ConnectionRefusedError()

    async def sleep(_):
        pass

    with pytest.raises(MigrationError, match='not reachable'):
        run(migrate_on_startup(connect, attempts=3, delay=0, sleep=sleep))


def test_project_migrations_are_safe_to_rerun():
    # The runner relies on this for databases that ran migrations by hand
    for path in migrations.migration_files():
        sql = path.read_text(encoding='utf-8').upper()
        for statement in ('CREATE TABLE ', 'CREATE INDEX ', 'ADD COLUMN ', 'DROP CONSTRAINT '):
            for line in sql.splitlines():
                if statement in line and not line.lstrip().startswith('--'):
                    assert 'IF NOT EXISTS' in line or 'IF EXISTS' in line, f'{path.name}: {line.strip()}'
