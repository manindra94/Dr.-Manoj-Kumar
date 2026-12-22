/**
 * Shared URL validation, CSV escaping, and upload size safety utilities.
 */

export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

const ORCID_ID_PATTERN = /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/i;

/**
 * Validates an external link or relative path, rejecting unsafe schemes such as
 * javascript:, vbscript:, and data:. Optionally converts bare ORCID IDs to
 * canonical https://orcid.org/ URLs.
 */
export function getSafeExternalUrl(
  url?: string | null,
  options?: { isOrcid?: boolean }
): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;

  if (options?.isOrcid && ORCID_ID_PATTERN.test(trimmed)) {
    return `https://orcid.org/${trimmed.toUpperCase()}`;
  }

  // Allow safe same-origin relative paths (reject protocol-relative //).
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  // Allow safe in-page hash anchors.
  if (trimmed.startsWith('#')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Escapes a value for RFC 4180 CSV export and neutralizes leading formula
 * characters (=, +, -, @, tab, CR) to protect spreadsheet applications.
 */
export function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Checks whether an image file is within the allowed size limit and matches a
 * safe raster MIME type. Returns an error message if invalid, or null if valid.
 */
export function validateImageFile(
  file: File,
  maxBytes: number = MAX_IMAGE_UPLOAD_BYTES
): string | null {
  if (!file) return 'No file selected.';
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif', 'image/bmp'];
  if (!allowedTypes.includes(file.type.toLowerCase())) {
    return 'Unsupported image format. Please choose a PNG, JPG, WebP, GIF, or BMP file.';
  }
  if (file.size > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    return `Image is too large. Please select an image smaller than ${mb} MB.`;
  }
  return null;
}

/**
 * Formats an ISO or timestamp string safely without throwing on invalid dates.
 */
export function safeFormatDate(
  value?: string | number | Date | null,
  locale?: string,
  options?: Intl.DateTimeFormatOptions
): string {
  if (value === null || value === undefined || value === '') return 'N/A';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  try {
    return date.toLocaleString(locale, options);
  } catch {
    return date.toISOString().split('T')[0];
  }
}
