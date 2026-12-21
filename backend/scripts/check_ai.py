"""Send one made-up report to the configured AI, to check the LLM_* settings in .env."""

import sys

from app.ai.client import AIUnavailable, get_ai

if __name__ == "__main__":
    # The model may answer with emoji, which the default Windows console encoding rejects.
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        analysis = get_ai().analyze_report(
            {
                "today_report": {"mood": 2, "text": "I scrolled on my phone in bed until 2am."},
                "known_leads": [],
                "known_characters": [],
                "recent_reports": [],
            }
        )
    except AIUnavailable as exc:
        raise SystemExit(
            f"AI check failed: {exc.__cause__ or exc or 'see the message above'}"
        ) from None
    print(analysis.model_dump_json(indent=2))
