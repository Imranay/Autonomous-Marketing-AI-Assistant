"""
APScheduler autonomous optimization loop.
Runs the agent every N hours automatically.
"""
from __future__ import annotations
import asyncio
from datetime import datetime
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger

from backend.config import get_settings

settings = get_settings()
scheduler = AsyncIOScheduler()


async def _scheduled_agent_run():
    from backend.database import SessionLocal
    from backend.agent.core import AgentLoop
    db = SessionLocal()
    try:
        print(f"[{datetime.utcnow().isoformat()}] [SCHEDULER] Agent loop starting...")
        loop = AgentLoop(db)
        result = await loop.run_full_loop()
        print(f"[{datetime.utcnow().isoformat()}] [SCHEDULER] Loop complete: {result['campaigns_processed']} campaigns processed")
    except Exception as e:
        print(f"[{datetime.utcnow().isoformat()}] [SCHEDULER ERROR] {e}")
    finally:
        db.close()


def start_scheduler():
    scheduler.add_job(
        _scheduled_agent_run,
        trigger=IntervalTrigger(hours=settings.agent_loop_interval_hours),
        id="agent_optimization_loop",
        name="Autonomous Agent Optimization Loop",
        replace_existing=True,
        misfire_grace_time=300,
    )
    scheduler.start()
    print(f"[SCHEDULER] Agent scheduler started - running every {settings.agent_loop_interval_hours} hours")


def stop_scheduler():
    if scheduler.running:
        scheduler.shutdown(wait=False)
