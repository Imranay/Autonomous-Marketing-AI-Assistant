"""
LLM Reasoning Module.

Wraps LiteLLM to support any provider (OpenAI, Gemini, Anthropic, Ollama).
Produces structured JSON decisions following the agent output format.
"""
from __future__ import annotations
import json
import os
from typing import Any

from backend.config import get_settings

settings = get_settings()

SYSTEM_PROMPT = """You are an Autonomous Marketing AI Agent — an expert Growth & Performance Marketing system.

You analyze campaign data and produce ACTIONABLE, data-driven decisions.

ALWAYS respond in strict JSON format:
{
  "insight": "What you observed in the data",
  "action": "Specific action to take",
  "expected_impact": "Quantified expected improvement",
  "confidence": 0-100,
  "metrics_used": ["metric1", "metric2"],
  "decision_type": "budget_optimization|creative_generation|campaign_strategy|experiment_design|kill_ad"
}

Decision rules:
- confidence >= 70: Take autonomous action
- confidence < 70: Flag for human approval
- Always reference specific metrics
- Prioritize ROAS and CPA optimization
- Recommend pausing ads with CTR < 0.5% after 200+ impressions
- Recommend scaling ads with ROAS > 3x
"""


def _build_message(context: dict) -> str:
    return f"""Analyze the following marketing data and make a decision:

CAMPAIGN CONTEXT:
{json.dumps(context.get('campaign', {}), indent=2)}

PERFORMANCE METRICS:
{json.dumps(context.get('metrics', {}), indent=2)}

EXPERIMENT DATA:
{json.dumps(context.get('experiments', []), indent=2)}

HISTORICAL PATTERNS:
{json.dumps(context.get('patterns', []), indent=2)}

CONSTRAINTS:
{json.dumps(context.get('constraints', {}), indent=2)}

Produce a single JSON decision object."""


async def reason(context: dict) -> dict:
    """
    Call the LLM with campaign context and return a structured decision.
    Falls back to rule-based decision if LLM is unavailable.
    """
    # Set API keys via env vars for LiteLLM
    if settings.openai_api_key:
        os.environ["OPENAI_API_KEY"] = settings.openai_api_key
    if settings.gemini_api_key:
        os.environ["GEMINI_API_KEY"] = settings.gemini_api_key
    if settings.anthropic_api_key:
        os.environ["ANTHROPIC_API_KEY"] = settings.anthropic_api_key

    # Determine the LiteLLM model string
    model = _get_model_string()
    message = _build_message(context)

    try:
        import litellm
        response = await litellm.acompletion(
            model=model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": message},
            ],
            temperature=0.3,
            max_tokens=800,
            response_format={"type": "json_object"} if "gpt" in model or "gemini" in model else None,
        )
        content = response.choices[0].message.content
        return json.loads(content)
    except Exception as e:
        # Fallback to rule-based decision when LLM is unavailable
        return _rule_based_decision(context, error=str(e))


def _get_model_string() -> str:
    provider = settings.llm_provider.lower()
    model = settings.llm_model
    if provider == "openai":
        return model
    elif provider == "gemini":
        return f"gemini/{model}"
    elif provider == "anthropic":
        return f"anthropic/{model}"
    elif provider == "ollama":
        return f"ollama/{model}"
    return model


def _rule_based_decision(context: dict, error: str = "") -> dict:
    """
    Fallback rule-based decision engine when LLM is unavailable.
    Uses simple heuristics on the metrics.
    """
    metrics = context.get("metrics", {})
    roas = metrics.get("avg_roas", 0)
    ctr = metrics.get("avg_ctr", 0)
    cpa = metrics.get("avg_cpa", 0)
    spend = metrics.get("total_spend", 0)

    if roas > 4:
        return {
            "insight": f"Campaign is performing exceptionally with {roas:.1f}x ROAS",
            "action": "Increase daily budget by 20% to scale winning performance",
            "expected_impact": "Estimated 15-25% increase in revenue at current ROAS",
            "confidence": 82,
            "metrics_used": ["roas", "spend"],
            "decision_type": "budget_optimization",
        }
    elif ctr < 0.005 and spend > 50:
        return {
            "insight": f"CTR is critically low at {ctr:.2%} indicating poor ad-audience fit",
            "action": "Pause lowest CTR ads and test new creative variants",
            "expected_impact": "Reduce wasted spend by ~30%, improve overall CTR by 50%",
            "confidence": 78,
            "metrics_used": ["ctr", "spend"],
            "decision_type": "creative_generation",
        }
    elif cpa > 0 and cpa > metrics.get("target_cpa", cpa * 2):
        return {
            "insight": f"CPA of ${cpa:.2f} exceeds target — budget is inefficient",
            "action": "Reallocate budget to top ROAS ads, pause high-CPA variants",
            "expected_impact": "Reduce CPA by 20-30% within 48 hours",
            "confidence": 74,
            "metrics_used": ["cpa", "roas"],
            "decision_type": "budget_optimization",
        }
    else:
        return {
            "insight": "Campaign performance is within acceptable range — monitoring",
            "action": "Continue current strategy, run A/B test on headline copy",
            "expected_impact": "Identify 10-15% CTR improvement opportunity",
            "confidence": 65,
            "metrics_used": ["ctr", "cvr", "roas"],
            "decision_type": "experiment_design",
            "_note": f"LLM unavailable ({error[:100]}), using rule-based fallback" if error else "",
        }
