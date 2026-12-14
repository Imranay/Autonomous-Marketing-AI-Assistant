"""
Creative Generator — uses LLM to produce ad copy variants for A/B testing.
"""
from __future__ import annotations
import json
import os
from typing import List
from backend.config import get_settings
from backend.agent.reasoner import _get_model_string

settings = get_settings()

CREATIVE_SYSTEM_PROMPT = """You are an expert direct-response copywriter and performance marketer.
Generate compelling ad copy variants optimized for conversions.

ALWAYS respond with a JSON array of variants:
[
  {
    "variant_name": "Variant A",
    "headline": "Short punchy headline (max 40 chars)",
    "body_copy": "Engaging body copy (max 150 chars)",
    "cta": "Action-oriented CTA (max 20 chars)",
    "angle": "emotional|rational|urgency|social_proof|curiosity",
    "image_prompt": "Detailed image generation prompt for this ad",
    "rationale": "Why this variant will work"
  }
]
"""


async def generate_ad_variants(
    product_description: str,
    target_audience: str,
    usp: str,
    goal: str,
    platform: str,
    branding_guidelines: str = "",
    num_variants: int = 2,
) -> List[dict]:
    """Generate N ad copy variants for A/B testing."""
    if settings.openai_api_key:
        os.environ["OPENAI_API_KEY"] = settings.openai_api_key
    if settings.gemini_api_key:
        os.environ["GEMINI_API_KEY"] = settings.gemini_api_key

    model = _get_model_string()
    user_message = f"""Create {num_variants} distinct ad copy variants for A/B testing.

PRODUCT: {product_description}
TARGET AUDIENCE: {target_audience}
UNIQUE SELLING PROPOSITION: {usp}
CAMPAIGN GOAL: {goal}
PLATFORM: {platform}
BRANDING GUIDELINES: {branding_guidelines or 'None specified'}

Each variant must test a DIFFERENT creative angle. Make them emotionally resonant and conversion-focused.
Return a JSON array of {num_variants} variant objects."""

    try:
        import litellm
        response = await litellm.acompletion(
            model=model,
            messages=[
                {"role": "system", "content": CREATIVE_SYSTEM_PROMPT},
                {"role": "user", "content": user_message},
            ],
            temperature=0.8,
            max_tokens=1500,
        )
        content = response.choices[0].message.content
        # Strip markdown code fences if present
        content = content.strip().lstrip("```json").lstrip("```").rstrip("```").strip()
        variants = json.loads(content)
        return variants if isinstance(variants, list) else [variants]
    except Exception as e:
        # Return fallback creative variants
        return _fallback_variants(product_description, usp, num_variants)


def _fallback_variants(product: str, usp: str, n: int) -> List[dict]:
    """Pre-written high-performing templates when LLM is unavailable."""
    templates = [
        {
            "variant_name": "Variant A — Curiosity",
            "headline": f"Why 10,000 users switched to this",
            "body_copy": f"{usp}. Join thousands who've already made the switch. Limited time offer — don't miss out.",
            "cta": "Try Free Today",
            "angle": "curiosity",
            "image_prompt": f"Professional lifestyle photo showing happy people using {product}, bright and modern style",
            "rationale": "Curiosity + social proof combination is proven to drive high CTR",
        },
        {
            "variant_name": "Variant B — Urgency",
            "headline": "Last chance: 50% off ends tonight",
            "body_copy": f"{usp}. Act now — this deal disappears at midnight. Over 10,000 happy customers can't be wrong.",
            "cta": "Claim My Discount",
            "angle": "urgency",
            "image_prompt": f"Bold countdown timer graphic with product showcase, red and gold color scheme, urgency feeling",
            "rationale": "Scarcity and urgency are top conversion drivers in performance ads",
        },
        {
            "variant_name": "Variant C — Rational",
            "headline": "Save 3 hours every week, guaranteed",
            "body_copy": f"{usp}. Measurable results in 7 days or your money back. No risk, all reward.",
            "cta": "Start Saving Time",
            "angle": "rational",
            "image_prompt": f"Clean infographic showing before/after comparison, minimalist design, blue and white palette",
            "rationale": "Specific, measurable benefits reduce skepticism from analytical buyers",
        },
        {
            "variant_name": "Variant D — Social Proof",
            "headline": '"This changed my business completely"',
            "body_copy": f"★★★★★ Rated #1 by 5,000+ professionals. {usp}. See why experts recommend it.",
            "cta": "Read Success Stories",
            "angle": "social_proof",
            "image_prompt": f"Collage of happy customer testimonials with 5-star ratings, warm and trustworthy tone",
            "rationale": "Social proof and expert endorsement reduce buyer hesitation",
        },
    ]
    return templates[:n]
