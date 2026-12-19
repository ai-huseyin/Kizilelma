import DOMPurify from "dompurify";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInlineMarkdown(line: string): string {
  return escapeHtml(line)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

/**
 * Converts lightweight archival Markdown (paragraphs, bold, italic, bullet lists, headings)
 * into safe HTML strictly sanitized with DOMPurify.
 */
export function renderSafeMarkdown(markdown: string | null | undefined): string {
  if (!markdown || !markdown.trim()) {
    return "";
  }

  // First pass: strip any raw HTML/script tags completely via DOMPurify
  const strippedInput = DOMPurify.sanitize(markdown, {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });

  const lines = strippedInput.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let inList = false;

  const closeListIfOpen = () => {
    if (inList) {
      blocks.push("</ul>");
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      closeListIfOpen();
      continue;
    }

    if (trimmed.startsWith("### ")) {
      closeListIfOpen();
      blocks.push(`<h4>${formatInlineMarkdown(trimmed.slice(4))}</h4>`);
      continue;
    }

    if (trimmed.startsWith("## ")) {
      closeListIfOpen();
      blocks.push(`<h3>${formatInlineMarkdown(trimmed.slice(3))}</h3>`);
      continue;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      if (!inList) {
        blocks.push("<ul>");
        inList = true;
      }
      blocks.push(`<li>${formatInlineMarkdown(trimmed.slice(2))}</li>`);
      continue;
    }

    closeListIfOpen();
    blocks.push(`<p>${formatInlineMarkdown(trimmed)}</p>`);
  }

  closeListIfOpen();

  return DOMPurify.sanitize(blocks.join(""), {
    ALLOWED_TAGS: ["p", "strong", "em", "code", "ul", "li", "h3", "h4", "br"],
    ALLOWED_ATTR: [],
  });
}
