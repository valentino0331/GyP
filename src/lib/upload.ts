import path from 'path';

export const ALLOWED_UPLOAD_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
  'text/plain',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.csv': 'text/csv',
  '.txt': 'text/plain',
};

/**
 * Resolves a canonical MIME type using browser-reported type with extension fallback.
 */
export function resolveUploadMimeType(fileName: string, reportedType?: string | null): string {
  const normalized = (reportedType || '').trim().toLowerCase();
  if (normalized === 'application/x-pdf') {
    return 'application/pdf';
  }
  if (normalized && ALLOWED_UPLOAD_TYPES.has(normalized)) {
    return normalized;
  }
  const ext = path.extname(fileName || '').toLowerCase();
  return EXTENSION_MIME_MAP[ext] || normalized || 'application/octet-stream';
}

/**
 * Builds a short, URL-safe public_id keeping the file extension so Cloudinary raw URLs stay under 255 chars.
 */
export function buildCloudinaryPublicId(fileName: string): string {
  const ext = path.extname(fileName || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
  const baseName = path.basename(fileName || 'archivo', path.extname(fileName || ''));
  const slug = baseName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40) || 'archivo';

  return `${Date.now()}-${slug}${ext}`;
}
