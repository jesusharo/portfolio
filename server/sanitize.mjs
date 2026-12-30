/**
 * Shared HTML sanitization for all editor-saved content.
 * Uses sanitize-html with a strict whitelist: only formatting tags
 * needed for the rich text editor — no scripts, no event handlers,
 * no iframes, no javascript: URLs.
 */
import sanitizeHtml from 'sanitize-html';

const RICH_TEXT_OPTIONS = {
  allowedTags: [
    'b', 'i', 'em', 'strong', 'u', 's',
    'h1', 'h2', 'h3', 'h4',
    'p', 'br', 'blockquote', 'pre', 'code',
    'ul', 'ol', 'li',
    'a', 'span',
  ],
  allowedAttributes: {
    a: ['href', 'target', 'rel'],
    '*': ['style'],
  },
  allowedStyles: {
    '*': {
      // Preserve colors produced by the browser/Tiptap as hex or rgb values.
      // Keep the grammar strict so arbitrary CSS cannot enter saved content.
      color: [
        /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i,
        /^rgb\(\s*(?:\d{1,3}\s*,\s*){2}\d{1,3}\s*\)$/i,
        /^rgba\(\s*(?:\d{1,3}\s*,\s*){3}(?:0|1|0?\.\d+)\s*\)$/i,
      ],
      'font-size': [/^(0\.85|1|1\.25|1\.5)rem$/],
      'text-align': [/^(left|center|right|justify)$/],
    },
  },
  allowedSchemes: ['https', 'http', 'mailto'],
  allowedSchemesByTag: { a: ['https', 'http', 'mailto'] },
  allowProtocolRelative: false,
  // Force safe values on links
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: {
        ...attribs,
        rel: 'noopener noreferrer',
        // strip any javascript: href that might slip through
        href: (attribs.href || '').replace(/^javascript:/i, ''),
      },
    }),
  },
};

/** Sanitize rich text HTML (from Tiptap / the content blocks editor). */
export function sanitizeRichText(html) {
  if (typeof html !== 'string') return '';
  return sanitizeHtml(html, RICH_TEXT_OPTIONS);
}

/** Strip ALL HTML from a plain-text field (e.g. project name). */
export function sanitizePlainText(text) {
  if (typeof text !== 'string') return '';
  return sanitizeHtml(text, { allowedTags: [], allowedAttributes: {} }).trim();
}

/** Strip HTML from multiline plain text while retaining intentional newlines. */
export function sanitizeMultilinePlainText(text) {
  if (typeof text !== 'string') return '';
  return sanitizePlainText(text).replace(/\r\n?/g, '\n');
}

/** Allow project-scoped colors only in standard six-digit hex notation. */
export function sanitizeHexColor(value, fallback = '#ffffff') {
  const color = typeof value === 'string' ? value.trim() : '';
  return /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
}

/** Limit the project description to the supported text alignment values. */
export function sanitizeTextAlign(value, fallback = 'center') {
  return ['left', 'center', 'right', 'justify'].includes(value) ? value : fallback;
}

/** Keep image captions as plain text with no more than three lines. */
export function sanitizeCaption(value) {
  if (typeof value !== 'string') return '';
  return sanitizePlainText(value).replace(/\r\n?/g, '\n').split('\n').slice(0, 3).join('\n');
}

/** Accept public HTTPS URLs only; do not store credentials or local-network targets. */
export function sanitizePreviewUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return '';
  try {
    const url = new URL(value.trim());
    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      !hostname ||
      !hostname.includes('.') ||
      hostname.includes(':') ||
      hostname === 'localhost' ||
      hostname.endsWith('.localhost') ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname.endsWith('.test') ||
      hostname.endsWith('.invalid') ||
      hostname.endsWith('.example')
    ) return '';

    const octets = hostname.split('.').map(Number);
    const isIpv4 = octets.length === 4 && octets.every(part => Number.isInteger(part) && part >= 0 && part <= 255);
    if (isIpv4) {
      const [a, b] = octets;
      if (
        a === 0 || a === 10 || a === 127 || a >= 224 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) ||
        (a === 100 && b >= 64 && b <= 127)
      ) return '';
    }

    return url.toString();
  } catch {
    return '';
  }
}

/**
 * Walk a content_blocks array and sanitize every richtext block's html field in place.
 * Returns a new array — does not mutate the original.
 */
export function sanitizeContentBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];
  const sanitizeCaptionFields = value => {
    if (!value || typeof value !== 'object') return value;
    return {
      ...value,
      ...(typeof value.caption === 'string' ? { caption: sanitizeCaption(value.caption) } : {}),
      ...(typeof value.caption_es === 'string' ? { caption_es: sanitizeCaption(value.caption_es) } : {}),
    };
  };
  const sanitizeImages = images => Array.isArray(images)
    ? images.map(sanitizeCaptionFields)
    : images;

  return blocks.map(block => {
    if (block?.type === 'sitepreview') {
      return {
        id: sanitizePlainText(typeof block.id === 'string' ? block.id : ''),
        type: 'sitepreview',
        url: sanitizePreviewUrl(block.url),
      };
    }
    if (block?.type === 'richtext') {
      return {
        ...block,
        ...(typeof block.html === 'string' ? { html: sanitizeRichText(block.html) } : {}),
        ...(typeof block.html_es === 'string' ? { html_es: sanitizeRichText(block.html_es) } : {}),
      };
    }
    if (block?.type === 'facts' || block?.type === 'metrics') {
      return {
        id: sanitizePlainText(block.id),
        type: block.type,
        items: (Array.isArray(block.items) ? block.items : []).slice(0, 12).map((item, index) => ({
          id: sanitizePlainText(item?.id) || `item-${index + 1}`,
          label: sanitizePlainText(item?.label),
          label_es: sanitizePlainText(item?.label_es),
          value: sanitizePlainText(item?.value),
          value_es: sanitizePlainText(item?.value_es),
        })),
      };
    }
    if (block?.type === 'callout') {
      return {
        id: sanitizePlainText(block.id),
        type: 'callout',
        text: sanitizeMultilinePlainText(block.text),
        text_es: sanitizeMultilinePlainText(block.text_es),
      };
    }
    if (block?.type === 'image') {
      return sanitizeCaptionFields(block);
    }
    if (block?.type === 'carousel') {
      const visibleCount = [1, 2, 3].includes(block.visible_count) ? block.visible_count : 3;
      return { ...block, images: sanitizeImages(block.images), visible_count: visibleCount };
    }
    if (block?.type === 'imagegrid' && Array.isArray(block.images)) {
      const columns = [1, 2, 3, 4].includes(block.columns) ? block.columns : 2;
      const rows = Array.isArray(block.rows)
        ? block.rows.map((row, index) => ({
            ...row,
            id: sanitizePlainText(row?.id) || `row-${index + 1}`,
            columns: [1, 2, 3, 4].includes(row?.columns) ? row.columns : columns,
            images: sanitizeImages(row?.images) || [],
          }))
        : undefined;
      return {
        ...block,
        columns,
        images: sanitizeImages(block.images),
        ...(rows ? { rows } : {}),
      };
    }
    return block;
  });
}
