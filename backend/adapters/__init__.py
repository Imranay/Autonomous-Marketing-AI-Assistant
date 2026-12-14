"""Adapters package."""
from backend.adapters.base import PlatformAdapter, SimulatedAdapter, get_adapter

__all__ = ["PlatformAdapter", "SimulatedAdapter", "get_adapter"]
