"""The course plan queries close their database connection, also when the query fails."""
import asyncio

import pytest

from modules import db_functions


class FakeConnection:
    def __init__(self, rows=(), error=None):
        self.rows, self.error, self.closed, self.queries = list(rows), error, False, []

    async def fetch(self, query, *args):
        self.queries.append((query, args))
        if self.error:
            raise self.error
        return self.rows

    async def close(self):
        self.closed = True


@pytest.fixture
def connections(monkeypatch):
    opened = []

    def make(**kwargs):
        async def get_connect():
            conn = FakeConnection(**kwargs)
            opened.append(conn)
            return conn
        monkeypatch.setattr(db_functions, 'get_connect', get_connect)
        return opened
    return make


@pytest.mark.parametrize('call', [
    lambda: db_functions.get_classes(),
    lambda: db_functions.get_course_plan('TTV22SAI'),
    lambda: db_functions.get_class_info('TTV22SAI'),
    lambda: db_functions.get_info('TT00CC51'),
])
def test_connection_is_closed(connections, call):
    opened = connections(rows=[{'class_id': 'TTV22SAI'}])
    assert asyncio.run(call()) == [{'class_id': 'TTV22SAI'}]
    assert len(opened) == 1 and opened[0].closed


def test_connection_is_closed_when_the_query_fails(connections):
    opened = connections(error=RuntimeError('database went away'))
    with pytest.raises(RuntimeError):
        asyncio.run(db_functions.get_course_plan('TTV22SAI'))
    assert opened[0].closed


def test_class_id_is_a_query_parameter(connections):
    opened = connections()
    asyncio.run(db_functions.get_course_plan("x'; DROP TABLE courses; --"))
    query, args = opened[0].queries[0]
    assert '$1' in query and args == ("x'; DROP TABLE courses; --",)
