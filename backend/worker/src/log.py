"""The logs of the render laptop: everything the worker prints also goes into backend/logs/worker.log.

The monthly backup has its own, backup.log, because it runs without a window too.

The file never grows forever. When it is full it becomes worker.log.1, the one before becomes worker.log.2 and so on,
and the oldest is deleted. The folder is only on this laptop: Git ignores it, because the log has titles of videos.
"""

import logging
import sys
from logging.handlers import RotatingFileHandler

from pipeline import BACKEND

LOG = BACKEND / "logs" / "worker.log"
FULL = 1_000_000  # bytes. A YouTube video needs about 50,000.
OLD_FILES = 5


class WindowAndLog:
    """Takes the place of the window for "print", and writes every finished line into the log too."""

    def __init__(self, window, log: logging.Logger):
        self.window, self.log = window, log
        self.unfinished = ""

    def write(self, text: str) -> None:
        self.window.write(text)
        *lines, self.unfinished = (self.unfinished + text).split("\n")
        for line in lines:
            if line.strip():
                self.log.info(line.rstrip())

    def flush(self) -> None:
        self.window.flush()


def keep_log(name: str = "worker") -> None:
    """From now on, everything that is printed also goes into the log with this name."""
    LOG.parent.mkdir(exist_ok=True)
    file = RotatingFileHandler(LOG.with_name(f"{name}.log"), maxBytes=FULL, backupCount=OLD_FILES, encoding="utf-8")
    log = logging.getLogger(name)
    log.setLevel(logging.INFO)
    log.propagate = False
    log.addHandler(file)
    sys.stdout, sys.stderr = WindowAndLog(sys.stdout, log), WindowAndLog(sys.stderr, log)
