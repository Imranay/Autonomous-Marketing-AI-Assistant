"""Agent control endpoints — trigger optimization, check status."""
from __future__ import annotations
from typing import Optional
from fastapi import APIRouter, Depends, BackgroundTasks, Query
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.agent.core import AgentLoop

router = APIRouter(prefix="/agent", tags=["agent"])

# Will be injected by main.py after WebSocket manager is ready
manager = None

# Simple in-memory status store
_agent_status = {
    "is_running": False,
    "last_run": None,
    "last_result": None,
}


@router.post("/run")
async def trigger_agent_run(
    campaign_id: Optional[str] = Query(default=None),
    background_tasks: BackgroundTasks = BackgroundTasks(),
    db: Session = Depends(get_db),
):
    """Manually trigger a full agent optimization loop."""
    if _agent_status["is_running"]:
        return {"status": "already_running", "message": "Agent loop is already in progress"}

    background_tasks.add_task(_run_agent_bg, campaign_id)
    return {"status": "triggered", "campaign_id": campaign_id}


@router.get("/status")
def get_agent_status():
    """Get current agent status and last run result."""
    return _agent_status


async def _run_agent_bg(campaign_id: Optional[str] = None):
    from backend.database import SessionLocal
    from datetime import datetime
    db = SessionLocal()
    try:
        _agent_status["is_running"] = True
        broadcast_fn = manager.broadcast if manager else None
        loop = AgentLoop(db, broadcast_fn=broadcast_fn)
        result = await loop.run_full_loop(campaign_id=campaign_id)
        _agent_status["last_result"] = result
        _agent_status["last_run"] = datetime.utcnow().isoformat()
    finally:
        _agent_status["is_running"] = False
        db.close()
