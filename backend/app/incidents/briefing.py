"""Prepare a restricted preview and audit each request before calling the model."""
import re

from fastapi import HTTPException

from ..access.identity import record_event
from ..ai import brief
from . import service

# Best-effort only. Names and other contextual details still require human review.
IDENTIFIERS = re.compile(
    r"https?://\S+|\S+@\S+|\bCT-\d+-\d+\b|[+-]?\d{1,3}\.\d{4,}|\+?\d(?:[\s()-]*\d){7,}",
    re.IGNORECASE,
)
ACTION = "incident.brief_requested"


def preview(incident):
    text = IDENTIFIERS.sub("…", incident["description"])
    return re.sub(r"(?<!\w)" + re.escape(incident["reporter"]) + r"(?!\w)", "…", text, flags=re.I)


def reviewed_excerpt(source: str, excerpt: str) -> str:
    # Accept deletions only. A scoped incident must not become a generic chat endpoint.
    words = iter(source.split())
    selected = excerpt.split()
    if not any(char.isalpha() for char in excerpt) or not all(word in words for word in selected):
        raise HTTPException(422, "Remove sensitive words without adding or changing text")
    return " ".join(selected)


def generate(db, user, incident_id, data, settings):
    incident = service.detail(db, user, incident_id)
    if not settings.openai_api_key:
        raise HTTPException(503, "Summaries are disabled")
    excerpt = reviewed_excerpt(preview(incident), data.excerpt)
    record_event(db, user.id, user.organization_id, ACTION, incident_id,
                 {"model": settings.openai_model, "language": data.language})
    db.commit()  # Audit attempts even on failure and finish the transaction before calling OpenAI.
    try:
        return brief.summarize(settings, excerpt, data.language)
    except brief.BriefUnavailable:
        raise HTTPException(503, "Summary temporarily unavailable") from None
