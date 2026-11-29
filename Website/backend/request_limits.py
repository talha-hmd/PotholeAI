import math
import os
from time import monotonic

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from .scan_resources import acquire_scan_lock


SCAN_PATHS = frozenset({"/api/detect", "/api/detect-video"})
WINDOW_SECONDS = 60


class ScanLimits:
    """Rate-limit uploads and serialize heavy scans before multipart parsing."""

    def __init__(self, app: ASGIApp, per_ip: int, total: int) -> None:
        if per_ip < 1 or total < 1:
            raise ValueError("Scan rate limits must be positive integers.")
        self.app = app
        self.per_ip = per_ip
        self.total = total
        self.reset_at = 0.0
        self.counts: dict[str, int] = {}
        self.count = 0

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
        else:
            try:
                lock = acquire_scan_lock()
            except OSError:
                response = JSONResponse(
                    {"detail": "Scan resources are temporarily unavailable. Try again shortly."},
                    status_code=503,
                    headers={"Retry-After": "2"},
                )
            else:
                if lock is not None:
                    self.counts[address] = count + 1
                    self.count += 1
                    try:
                        await self.app(scope, receive, send)
                    finally:
                        os.close(lock)
                    return
                response = JSONResponse(
                    {"detail": "Another scan is in progress. Wait for it to finish, then retry."},
                    status_code=429,
                    headers={"Retry-After": "2"},
                )
        await response(scope, receive, send)
