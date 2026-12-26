"""Starts the real render worker for the full test, but connected to the stand-ins.

It never reads backend/.env, so a test can't touch the school's data. full-path.mjs starts it.
"""

import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend" / "worker" / "src"))
import worker  # noqa: E402 (it can only be found after the line above)

# Its own folder, so that it doesn't get in the way of a real worker
worker.OUTPUT = Path(os.environ["TEST_FOLDER"])
worker.STOP_FILE = worker.OUTPUT / "stop-worker"
worker.read_settings = lambda: [os.environ[name] for name in worker.SETTINGS]
worker.keep_log = lambda: None

worker.main()
