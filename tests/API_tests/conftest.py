import pytest

from API.rate_limit import ai_limiter, auth_limiter, curriculum_limiter, electives_limiter, review_limiter


@pytest.fixture(autouse=True)
def reset_rate_limits():
    """Every test starts with empty counters, so tests don't affect each other."""
    auth_limiter.reset()
    ai_limiter.reset()
    review_limiter.reset()
    electives_limiter.reset()
    curriculum_limiter.reset()
    yield
    curriculum_limiter.reset()
    auth_limiter.reset()
    ai_limiter.reset()
    review_limiter.reset()
    electives_limiter.reset()
