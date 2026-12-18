"""Markdown and HTML sanitization utilities for user-facing historical content."""

from __future__ import annotations

import re

_DANGEROUS_BLOCK_RE = re.compile(
    r"<\s*(script|style|iframe|object|embed|svg|form|noscript)\b[^>]*>.*?<\s*/\s*\1\s*>",
    re.IGNORECASE | re.DOTALL,
)
_DANGEROUS_VOID_RE = re.compile(
    r"<\s*(script|style|iframe|object|embed|svg|form|meta|link|base)\b[^>]*/?>",
    re.IGNORECASE,
)
_EVENT_HANDLER_RE = re.compile(
    r"""\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)""",
    re.IGNORECASE,
)
_JS_URI_RE = re.compile(
    r"""(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2""",
    re.IGNORECASE,
)


def sanitize_markdown(content: str | None) -> str | None:
    """Strip executable HTML tags, inline event handlers, and javascript: URIs."""
    if content is None:
        return None
    cleaned = _DANGEROUS_BLOCK_RE.sub("", content)
    cleaned = _DANGEROUS_VOID_RE.sub("", cleaned)
    cleaned = _EVENT_HANDLER_RE.sub("", cleaned)
    cleaned = _JS_URI_RE.sub(r'\1=\2#\2', cleaned)
    return cleaned.strip()
