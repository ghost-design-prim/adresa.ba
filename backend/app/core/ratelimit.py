import time
from collections import defaultdict, deque


class RateLimit:
    def __init__(self, max_calls: int, per_seconds: float):
        self.max_calls, self.per_seconds = max_calls, per_seconds
        self._calls: dict[str, deque] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        calls = self._calls[key]
        while calls and now - calls[0] > self.per_seconds:
            calls.popleft()
        if len(calls) >= self.max_calls:
            return False
        calls.append(now)
        if len(self._calls) > 10_000:
            for k in [k for k, v in self._calls.items() if not v or now - v[-1] > self.per_seconds]:
                del self._calls[k]
        return True

    def reset(self) -> None:
        self._calls.clear()

