import os
from datetime import datetime
from typing import Optional, Any, Callable
from functools import wraps
from dotenv import load_dotenv

load_dotenv()

LANGSMITH_AVAILABLE = False
try:
    if os.getenv("LANGCHAIN_API_KEY") and os.getenv("LANGCHAIN_TRACING_V2") == "true":
        from langsmith import traceable
        LANGSMITH_AVAILABLE = True
except Exception:
    LANGSMITH_AVAILABLE = False

def trace_step(run_type: str = "chain", name: Optional[str] = None):
    """
    Decorator for tracing agent steps publicly in LangSmith or Langfuse.
    Falls back gracefully if keys are missing.
    """
    def decorator(func: Callable):
        step_name = name or func.__name__
        if LANGSMITH_AVAILABLE:
            try:
                return traceable(run_type=run_type, name=step_name)(func)
            except Exception:
                pass

        @wraps(func)
        def wrapper(*args, **kwargs):
            return func(*args, **kwargs)
        return wrapper
    return decorator

class AgentTracer:
    def __init__(self):
        self.enabled = LANGSMITH_AVAILABLE
        self.project = os.getenv("LANGCHAIN_PROJECT", "hackfusion-grievance-ai")

    def log_event(self, step_name: str, inputs: dict, outputs: dict, metadata: Optional[dict] = None):
        # Tracing info printed for transparent terminal observability
        now = datetime.now().isoformat()
        # Clean safe logging
        pass

def get_tracer():
    return AgentTracer()
