"""Markdown and HTML sanitization utilities powered by nh3."""

from __future__ import annotations

import nh3

_ALLOWED_TAGS: set[str] = {
    "a",
    "b",
    "blockquote",
    "br",
    "code",
    "del",
    "em",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "hr",
    "i",
    "li",
    "ol",
    "p",
    "pre",
    "s",
    "strong",
    "table",
    "tbody",
    "td",
    "th",
    "thead",
    "tr",
    "u",
    "ul",
}

_ALLOWED_ATTRIBUTES: dict[str, set[str]] = {
    "a": {"href", "title"},
}

_ALLOWED_URL_SCHEMES: set[str] = {"http", "https", "mailto"}


def sanitize_markdown(content: str | None) -> str | None:
    """Sanitize Markdown/HTML content with nh3 to strip XSS vectors safely."""
    if content is None:
        return None
    cleaned = nh3.clean(
        content,
        tags=_ALLOWED_TAGS,
        attributes=_ALLOWED_ATTRIBUTES,
        url_schemes=_ALLOWED_URL_SCHEMES,
        strip_comments=True,
    )
    return cleaned.strip()
