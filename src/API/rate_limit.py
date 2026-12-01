"""
In-memory sliding-window rate limiting.

Good enough for a single API process (the current docker-compose setup).
With several workers or servers each would keep its own counts; then the
counters should move to a shared store such as Redis.
"""
import os
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request, status

from API.auth import get_current_user_id


class RateLimiter:
    """Allows at most `max_requests` per `window_seconds` for each key."""

    def __init__(self, max_requests: int, window_seconds: float):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque] = defaultdict(deque)

    def hit(self, key: str) -> None:
        """Records one request, or raises 429 if the key is over its limit."""
        now = time.monotonic()
        hits = self._hits[key]
        # Drop timestamps that have slid out of the window
        while hits and hits[0] <= now - self.window_seconds:
            hits.popleft()

        if len(hits) >= self.max_requests:
            retry_after = int(hits[0] + self.window_seconds - now) + 1
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many requests, try again later",
                headers={'Retry-After': str(retry_after)},
            )
        hits.append(now)

    def reset(self) -> None:
        self._hits.clear()


auth_limiter = RateLimiter(
    max_requests=int(os.getenv('AUTH_RATE_LIMIT', '10')),
    window_seconds=float(os.getenv('AUTH_RATE_WINDOW_SECONDS', '60')),
)
ai_limiter = RateLimiter(
    max_requests=int(os.getenv('AI_RATE_LIMIT', '20')),
    window_seconds=float(os.getenv('AI_RATE_WINDOW_SECONDS', '600')),
)
electives_limiter = RateLimiter(
    max_requests=int(os.getenv('ELECTIVES_RATE_LIMIT', '60')),
    window_seconds=float(os.getenv('ELECTIVES_RATE_WINDOW_SECONDS', '600')),
)
curriculum_limiter = RateLimiter(
    max_requests=int(os.getenv('CURRICULUM_RATE_LIMIT', '10')),
    window_seconds=float(os.getenv('CURRICULUM_RATE_WINDOW_SECONDS', '3600')),
)
review_limiter = RateLimiter(
    max_requests=int(os.getenv('REVIEW_RATE_LIMIT', '30')),
    window_seconds=float(os.getenv('REVIEW_RATE_WINDOW_SECONDS', '600')),
)


def limit_auth(request: Request) -> None:
    """Per client IP: slows down password guessing and mass sign-ups."""
    client_ip = request.client.host if request.client else 'unknown'
    auth_limiter.hit(client_ip)


def limit_ai(current_user_id: int = Depends(get_current_user_id)) -> int:
    """Per logged-in user: keeps one account from monopolising Ollama."""
    ai_limiter.hit(f'user:{current_user_id}')
    return current_user_id


def limit_reviews(current_user_id: int = Depends(get_current_user_id)) -> int:
    """Per logged-in user: limits review writes and reports (spam, mass reporting)."""
    review_limiter.hit(f'user:{current_user_id}')
    return current_user_id


def limit_electives(current_user_id: int = Depends(get_current_user_id)) -> int:
    """Per logged-in user: course detail lookups go to Opintopolku when not cached."""
    electives_limiter.hit(f'user:{current_user_id}')
    return current_user_id


def limit_curriculum(current_user_id: int = Depends(get_current_user_id)) -> int:
    """Per logged-in user: curriculum uploads rewrite a whole class plan, so only a few an hour."""
    curriculum_limiter.hit(f'user:{current_user_id}')
    return current_user_id
