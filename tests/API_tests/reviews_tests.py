"""
Course review API tests. reviews_db is replaced with an in-memory fake that keeps
the same rules as the SQL: one review per user and course, completed courses only,
tips hidden after enough reports (except from their author), no reviewer identity out.
"""
import os
from datetime import datetime, timezone

os.environ.setdefault('JWT_SECRET', 't' * 32)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

import API.reviews as reviews_module  # noqa: E402
import API.courseplanAPI as api_module  # noqa: E402
from API.auth import create_access_token  # noqa: E402
from API.rate_limit import review_limiter  # noqa: E402
from modules.reviews_db import REPORT_HIDE_THRESHOLD, course_key_of  # noqa: E402

client = TestClient(api_module.app)


def auth(user_id=1):
    return {'Authorization': f'Bearer {create_access_token(user_id)}'}


class FakeReviewsDB:
    course_key_of = staticmethod(course_key_of)

    def __init__(self):
        self.completed = {}   # user_id -> set of course keys
        self.rows = {}        # id -> review row incl. user_id
        self.reports = set()  # (review_id, user_id)
        self.next_id = 1

    def complete(self, user_id, *names):
        self.completed.setdefault(user_id, set()).update(course_key_of(n) for n in names)

    @staticmethod
    def _public(row):
        return {k: row[k] for k in ('id', 'course_name', 'difficulty', 'workload', 'tip', 'updated_at')}

    async def has_completed(self, user_id, key):
        return key in self.completed.get(user_id, set())

    async def list_mine(self, user_id):
        return [self._public(r) for r in self.rows.values() if r['user_id'] == user_id]

    async def upsert_review(self, user_id, course_name, key, review):
        existing = next((r for r in self.rows.values() if r['user_id'] == user_id and r['course_key'] == key), None)
        if existing is None:
            existing = {'id': self.next_id, 'user_id': user_id, 'course_key': key}
            self.rows[self.next_id] = existing
            self.next_id += 1
        existing.update(course_name=course_name, difficulty=review['difficulty'], workload=review['workload'],
                        tip=review.get('tip'), updated_at=datetime.now(timezone.utc))
        self.reports = {(rid, uid) for rid, uid in self.reports if rid != existing['id']}
        return self._public(existing)

    async def delete_review(self, user_id, review_id):
        row = self.rows.get(review_id)
        if not row or row['user_id'] != user_id:
            return False
        del self.rows[review_id]
        return True

    async def summaries(self):
        by_key = {}
        for r in self.rows.values():
            by_key.setdefault(r['course_key'], []).append(r)
        return [{
            'course_key': key, 'course_name': rows[-1]['course_name'], 'count': len(rows),
            'difficulty': round(sum(r['difficulty'] for r in rows) / len(rows), 1),
            'workload': round(sum(r['workload'] for r in rows) / len(rows), 1),
        } for key, rows in sorted(by_key.items())]

    async def course_reviews(self, key, viewer_id, limit=30):
        out = []
        for r in self.rows.values():
            if r['course_key'] != key:
                continue
            reports = sum(1 for rid, _ in self.reports if rid == r['id'])
            mine = r['user_id'] == viewer_id
            out.append({
                'id': r['id'], 'difficulty': r['difficulty'], 'workload': r['workload'], 'updated_at': r['updated_at'],
                'mine': mine, 'reported': (r['id'], viewer_id) in self.reports,
                'tip': r['tip'] if mine or reports < REPORT_HIDE_THRESHOLD else None,
            })
        return out[:limit]

    async def report_review(self, user_id, review_id):
        row = self.rows.get(review_id)
        if not row:
            return 'not_found'
        if row['user_id'] == user_id:
            return 'own'
        self.reports.add((review_id, user_id))
        return None


@pytest.fixture
def db(monkeypatch):
    fake = FakeReviewsDB()
    monkeypatch.setattr(reviews_module, 'reviews_db', fake)
    return fake


REVIEW = {'course_name': 'Tietokannat', 'difficulty': 4, 'workload': 3, 'tip': 'Start the project early.'}


def test_can_review_a_completed_course(db):
    db.complete(1, 'Tietokannat')
    saved = client.put('/reviews', json=REVIEW, headers=auth())
    assert saved.status_code == 200
    assert saved.json()['difficulty'] == 4
    assert [r['course_name'] for r in client.get('/reviews/mine', headers=auth()).json()] == ['Tietokannat']


def test_cannot_review_a_course_not_completed(db):
    response = client.put('/reviews', json=REVIEW, headers=auth())
    assert response.status_code == 403
    assert db.rows == {}


def test_course_name_matching_ignores_case_and_spaces(db):
    db.complete(1, 'Tietokannat')
    assert client.put('/reviews', json={**REVIEW, 'course_name': '  tietokannat '}, headers=auth()).status_code == 200


def test_second_save_updates_instead_of_duplicating(db):
    db.complete(1, 'Tietokannat')
    client.put('/reviews', json=REVIEW, headers=auth())
    client.put('/reviews', json={**REVIEW, 'difficulty': 2}, headers=auth())
    mine = client.get('/reviews/mine', headers=auth()).json()
    assert len(mine) == 1 and mine[0]['difficulty'] == 2


def test_blank_tip_is_stored_as_none(db):
    db.complete(1, 'Tietokannat')
    assert client.put('/reviews', json={**REVIEW, 'tip': '   '}, headers=auth()).json()['tip'] is None


@pytest.mark.parametrize('bad', [
    {**REVIEW, 'difficulty': 0},
    {**REVIEW, 'workload': 6},
    {**REVIEW, 'tip': 'x' * 501},
    {**REVIEW, 'course_name': '   '},
    {'course_name': 'Tietokannat'},
])
def test_validates_input(db, bad):
    db.complete(1, 'Tietokannat')
    assert client.put('/reviews', json=bad, headers=auth()).status_code == 422


def test_summary_averages_ratings(db):
    for user, difficulty in [(1, 4), (2, 2)]:
        db.complete(user, 'Tietokannat')
        client.put('/reviews', json={**REVIEW, 'difficulty': difficulty}, headers=auth(user))
    summary = client.get('/reviews/summary', headers=auth()).json()
    assert summary == [{'course_key': 'tietokannat', 'course_name': 'Tietokannat', 'count': 2,
                        'difficulty': 3.0, 'workload': 3.0}]


def test_course_reviews_are_anonymous(db):
    db.complete(1, 'Tietokannat')
    client.put('/reviews', json=REVIEW, headers=auth(1))
    body = client.get('/reviews/course', params={'name': 'Tietokannat'}, headers=auth(2)).json()
    review = body['reviews'][0]
    assert review['mine'] is False
    assert 'user_id' not in review and 'name' not in review
    assert body['summary']['count'] == 1


def test_only_the_author_can_delete(db):
    db.complete(1, 'Tietokannat')
    review_id = client.put('/reviews', json=REVIEW, headers=auth(1)).json()['id']
    assert client.delete(f'/reviews/{review_id}', headers=auth(2)).status_code == 404
    assert client.delete(f'/reviews/{review_id}', headers=auth(1)).status_code == 204
    assert db.rows == {}


def test_reported_tip_is_hidden_from_others_but_not_its_author(db):
    db.complete(1, 'Tietokannat')
    review_id = client.put('/reviews', json=REVIEW, headers=auth(1)).json()['id']
    for reporter in range(2, 2 + REPORT_HIDE_THRESHOLD):
        assert client.post(f'/reviews/{review_id}/report', headers=auth(reporter)).status_code == 204

    seen_by_other = client.get('/reviews/course', params={'name': 'Tietokannat'}, headers=auth(99)).json()
    assert seen_by_other['reviews'][0]['tip'] is None
    seen_by_author = client.get('/reviews/course', params={'name': 'Tietokannat'}, headers=auth(1)).json()
    assert seen_by_author['reviews'][0]['tip'] == REVIEW['tip']


def test_editing_clears_reports(db):
    db.complete(1, 'Tietokannat')
    review_id = client.put('/reviews', json=REVIEW, headers=auth(1)).json()['id']
    for reporter in range(2, 2 + REPORT_HIDE_THRESHOLD):
        client.post(f'/reviews/{review_id}/report', headers=auth(reporter))
    client.put('/reviews', json={**REVIEW, 'tip': 'Rewritten tip'}, headers=auth(1))
    seen = client.get('/reviews/course', params={'name': 'Tietokannat'}, headers=auth(99)).json()
    assert seen['reviews'][0]['tip'] == 'Rewritten tip'


def test_cannot_report_own_or_missing_review(db):
    db.complete(1, 'Tietokannat')
    review_id = client.put('/reviews', json=REVIEW, headers=auth(1)).json()['id']
    assert client.post(f'/reviews/{review_id}/report', headers=auth(1)).status_code == 400
    assert client.post('/reviews/999/report', headers=auth(2)).status_code == 404


def test_requires_login(db):
    assert client.get('/reviews/summary').status_code == 401
    assert client.put('/reviews', json=REVIEW).status_code == 401


def test_review_writes_are_rate_limited(db):
    db.complete(1, 'Tietokannat')
    for _ in range(review_limiter.max_requests):
        assert client.put('/reviews', json=REVIEW, headers=auth()).status_code == 200
    assert client.put('/reviews', json=REVIEW, headers=auth()).status_code == 429


def test_course_key_normalisation():
    assert course_key_of('  Data-alustat \t ') == 'data-alustat'
    assert course_key_of('Ohjelmoinnin   PERUSTEET') == 'ohjelmoinnin perusteet'
