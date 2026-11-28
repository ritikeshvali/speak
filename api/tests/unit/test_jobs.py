import time

from app.services.jobs import JobQueue, JobRejected


def _wait(q, job):
    for _ in range(100):
        if q.get(job.id).status in ("done", "failed"):
            return q.get(job.id)
        time.sleep(0.01)


def test_job_done_failed_and_rejected():
    q = JobQueue()
    assert _wait(q, q.submit(lambda: 42)).result == 42
    def no(): raise JobRejected("No speech was heard.")
    assert _wait(q, q.submit(no)).error == "No speech was heard."
    def boom(): raise RuntimeError("x")
    assert _wait(q, q.submit(boom)).error.startswith("Scoring failed")


def test_queue_is_bounded():
    import threading
    import pytest
    from app.services.jobs import QueueFull
    gate = threading.Event()
    q = JobQueue(max_queued=2)
    q.submit(gate.wait)            # running (blocks the worker)
    time.sleep(0.05)
    q.submit(lambda: 1)
    q.submit(lambda: 2)            # two queued
    with pytest.raises(QueueFull):
        q.submit(lambda: 3)
    gate.set()
