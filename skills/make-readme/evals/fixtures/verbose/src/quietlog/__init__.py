"""Rate-limit repeated log messages."""

import logging
import time

__all__ = ["RateLimitFilter", "install"]


class RateLimitFilter(logging.Filter):
    """Drop a record when the same (logger, level, msg template) was emitted
    within ``interval`` seconds. Every ``summary_every`` drops, let one record
    through with "(suppressed N similar)" appended."""

    def __init__(self, interval: float = 60.0, summary_every: int = 100):
        super().__init__()
        self.interval = interval
        self.summary_every = summary_every
        self._last: dict[tuple, float] = {}
        self._dropped: dict[tuple, int] = {}

    def filter(self, record: logging.LogRecord) -> bool:
        key = (record.name, record.levelno, record.msg)
        now = time.monotonic()
        last = self._last.get(key)
        if last is None or now - last >= self.interval:
            self._last[key] = now
            dropped = self._dropped.pop(key, 0)
            if dropped:
                record.msg = f"{record.msg} (suppressed {dropped} similar)"
            return True
        self._dropped[key] = self._dropped.get(key, 0) + 1
        if self._dropped[key] % self.summary_every == 0:
            record.msg = f"{record.msg} (suppressed {self._dropped[key]} similar)"
            return True
        return False


def install(logger: logging.Logger | None = None, interval: float = 60.0, summary_every: int = 100) -> RateLimitFilter:
    """Attach a RateLimitFilter to every handler of ``logger`` (root when None)."""
    target = logger or logging.getLogger()
    flt = RateLimitFilter(interval=interval, summary_every=summary_every)
    for handler in target.handlers:
        handler.addFilter(flt)
    return flt
