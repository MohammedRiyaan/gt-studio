"""Keeps the laptop awake while a video is being made. Afterwards it may sleep again as usual."""

import ctypes
from contextlib import contextmanager

# The names and numbers are from Windows: SetThreadExecutionState
STAY = 0x80000000  # until the next call, not only for a moment
SYSTEM_NEEDED = 0x00000001  # The laptop must not sleep. The screen may still go dark.

set_state = ctypes.windll.kernel32.SetThreadExecutionState
set_state.argtypes, set_state.restype = [ctypes.c_uint32], ctypes.c_uint32


@contextmanager
def keep_awake():
    """Windows decides two things itself: closing the lid still means sleep, and on battery this ends after a while."""
    set_state(STAY | SYSTEM_NEEDED)
    try:
        yield
    finally:
        set_state(STAY)
