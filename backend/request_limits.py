import math
from time import monotonic

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send


SCAN_PATHS = frozenset({"/api/detect", "/api/detect-video"})
WINDOW_SECONDS = 60


class ScanLimits:
    """Bound upload admission for the single API worker before multipart parsing."""

    def __init__(self, app: ASGIApp, per_ip: int, total: int) -> None:
        if per_ip < 1 or total < 1:
            raise ValueError("Scan rate limits must be positive integers.")
        self.app = app
        self.per_ip = per_ip
        self.total = total
        self.reset_at = 0.0
        self.counts: dict[str, int] = {}
        self.count = 0
        self.active: set[str] = set()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope["method"] != "POST":
            await self.app(scope, receive, send)
            return

        path = scope["path"].rstrip("/")
        if path not in SCAN_PATHS:
            await self.app(scope, receive, send)
            return

        now = monotonic()
        if now >= self.reset_at:
            self.reset_at = now + WINDOW_SECONDS
            self.counts.clear()
            self.count = 0

        # Uvicorn resolves the peer from forwarded headers only for trusted proxies.
        peer = scope.get("client")
        address = peer[0] if peer else "unknown"
        count = self.counts.get(address, 0)
        if count >= self.per_ip or self.count >= self.total:
            retry = max(1, math.ceil(self.reset_at - now))
            response = JSONResponse(
                {"detail": f"Scan rate limit reached. Try again in {retry} seconds."},
                status_code=429,
                headers={"Retry-After": str(retry)},
            )
        elif path in self.active:
            response = JSONResponse(
                {"detail": "Another scan of this type is in progress. Try again shortly."},
                status_code=429,
                headers={"Retry-After": "2"},
            )
        else:
            # There is no await between checking and reserving admission.
            self.counts[address] = count + 1
            self.count += 1
            self.active.add(path)
            try:
                await self.app(scope, receive, send)
            finally:
                self.active.remove(path)
            return
        await response(scope, receive, send)
