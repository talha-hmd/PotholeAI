import errno
import os
from pathlib import Path
from tempfile import gettempdir


MIB = 1024 * 1024
IMAGE_HEADROOM = 768 * MIB
VIDEO_HEADROOM = 1536 * MIB
MODEL_HEADROOM = 768 * MIB
WORKER_HEADROOM = 256 * MIB
LOW_MEMORY_MESSAGE = "Not enough available memory to scan safely. Close other apps or retry shortly."


def acquire_scan_lock() -> int | None:
    # Keep the same lock file for processes sharing this user's temp directory.
    user = os.getuid() if hasattr(os, "getuid") else "local"
    path = Path(gettempdir()) / f"potholeai-scan-{user}.lock"
    fd = os.open(path, os.O_CREAT | os.O_RDWR | getattr(os, "O_NOFOLLOW", 0), 0o600)
    try:
        if os.name == "nt":
            import msvcrt

            msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
        else:
            import fcntl

            fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as error:
        os.close(fd)
        if error.errno in {errno.EACCES, errno.EAGAIN, errno.EDEADLK}:
            return None
        raise
    return fd


if os.name == "nt":
    from ctypes import POINTER, Structure, WinDLL, byref, c_size_t, c_uint64, sizeof
    from ctypes.wintypes import BOOL, DWORD, HANDLE

    JOB_OBJECT_EXTENDED_LIMIT_INFORMATION = 9
    JOB_OBJECT_LIMIT_PROCESS_MEMORY = 0x100

    class MemoryStatus(Structure):
        _fields_ = [
            ("length", DWORD), ("load", DWORD), ("total_physical", c_uint64),
            ("available_physical", c_uint64), ("commit_limit", c_uint64),
            ("available_commit", c_uint64), ("total_virtual", c_uint64),
            ("available_virtual", c_uint64), ("available_extended", c_uint64),
        ]

    class BasicJobLimits(Structure):
        _fields_ = [
            ("process_time", c_uint64), ("job_time", c_uint64), ("flags", DWORD),
            ("min_working_set", c_size_t), ("max_working_set", c_size_t), ("process_count", DWORD),
            ("affinity", c_size_t), ("priority", DWORD), ("scheduling", DWORD),
        ]

    class ExtendedJobLimits(Structure):
        _fields_ = [
            ("basic", BasicJobLimits), ("io_counters", c_uint64 * 6),
            ("process_memory", c_size_t), ("job_memory", c_size_t),
            ("peak_process_memory", c_size_t), ("peak_job_memory", c_size_t),
        ]

    class ProcessMemoryCounters(Structure):
        _fields_ = [("length", DWORD), ("page_faults", DWORD),
                    ("counters", c_size_t * 8), ("private_usage", c_size_t)]

    kernel32 = WinDLL("kernel32")
    memory_status = kernel32.GlobalMemoryStatusEx
    memory_status.argtypes = (POINTER(MemoryStatus),)
    memory_status.restype = BOOL
    query_job = kernel32.QueryInformationJobObject
    query_job.argtypes = (HANDLE, DWORD, POINTER(ExtendedJobLimits), DWORD, POINTER(DWORD))
    query_job.restype = BOOL
    current_process = kernel32.GetCurrentProcess
    current_process.restype = HANDLE
    get_process_memory = kernel32.K32GetProcessMemoryInfo
    get_process_memory.argtypes = (HANDLE, POINTER(ProcessMemoryCounters), DWORD)
    get_process_memory.restype = BOOL


def require_memory(headroom: int) -> None:
    if os.name == "nt":
        memory = MemoryStatus()
        memory.length = sizeof(memory)
        if memory_status(byref(memory)) and min(memory.available_physical, memory.available_commit) < headroom:
            raise MemoryError(LOW_MEMORY_MESSAGE)


def require_worker_memory(headroom: int) -> None:
    require_memory(headroom)
    if os.name == "nt":
        # GlobalMemoryStatusEx can omit a Windows Job's per-process commit limit.
        limits = ExtendedJobLimits()
        if (query_job(None, JOB_OBJECT_EXTENDED_LIMIT_INFORMATION, byref(limits), sizeof(limits), None)
                and limits.basic.flags & JOB_OBJECT_LIMIT_PROCESS_MEMORY):
            process = ProcessMemoryCounters()
            process.length = sizeof(process)
            if (get_process_memory(current_process(), byref(process), sizeof(process))
                    and limits.process_memory - process.private_usage < headroom):
                raise MemoryError(LOW_MEMORY_MESSAGE)


def is_memory_error(error: BaseException) -> bool:
    # Native libraries can wrap a NumPy MemoryError or return an OS error code.
    seen = set()
    while error is not None and id(error) not in seen:
        seen.add(id(error))
        if isinstance(error, MemoryError) or getattr(error, "errno", None) == errno.ENOMEM:
            return True
        if getattr(error, "winerror", None) in {8, 14, 1455}:
            return True
        if type(error).__module__ == "cv2" and getattr(error, "code", None) == -4:
            return True
        if isinstance(error, RuntimeError) and (
            type(error).__name__ == "OutOfMemoryError" or
            any(message in str(error).lower() for message in ("not enough memory", "can't allocate memory"))
        ):
            return True
        error = error.__cause__ or error.__context__
    return False
