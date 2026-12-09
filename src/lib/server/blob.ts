import 'server-only';
import { del, get } from '@vercel/blob';
import { HttpError } from './http';

/** Everything Audit Bee uploads sits under this folder in the store */
export const BLOB_ROOT = 'auditbee';

/**
 * Must match the store's own setting. The current store is public; a private
 * store is better for audit evidence and needs only this env var changed.
 * Either way the browser never gets a blob URL: files are served through
 * /api/documents/[id]/file, which checks who is asking.
 */
export function blobAccess(): 'public' | 'private' {
  return process.env.NEXT_PUBLIC_BLOB_ACCESS === 'private' ? 'private' : 'public';
}

export const GUIDE_MAX_BYTES = 40 * 1024 * 1024;
export const EVIDENCE_MAX_BYTES = 40 * 1024 * 1024;

export const ALLOWED_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'text/plain',
];

/**
 * A browser hands us back the URL of a file it uploaded. Only accept one that
 * is in a Vercel Blob store and under the folder we issued the token for, so
 * the server never fetches an arbitrary address.
 */
export function assertOwnBlob(url: string, prefix: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new HttpError(400, 'That upload link is not valid.');
  }
  const pathname = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
  if (
    parsed.protocol !== 'https:' ||
    !parsed.hostname.endsWith('.blob.vercel-storage.com') ||
    !pathname.startsWith(`${prefix}/`) ||
    pathname.includes('..')
  ) {
    throw new HttpError(400, 'That upload did not come from Audit Bee.');
  }
}

export async function readBlob(url: string, maxBytes: number): Promise<Buffer> {
  const result = await get(url, { access: blobAccess(), useCache: false });
  if (!result || result.statusCode !== 200) {
    throw new HttpError(404, 'The uploaded file could not be found. Upload it again.');
  }
  if (result.blob.size > maxBytes) {
    throw new HttpError(413, 'That file is larger than the upload limit.');
  }
  return Buffer.from(await new Response(result.stream).arrayBuffer());
}

export async function streamBlob(url: string) {
  return get(url, { access: blobAccess() });
}

export async function deleteBlobs(urls: (string | null | undefined)[]) {
  const list = urls.filter((u): u is string => !!u);
  if (list.length === 0) return;
  await del(list).catch((err) => console.error('[Audit Bee] blob delete failed', err));
}

export function fileKind(name: string): 'pdf' | 'docx' | 'txt' {
  const ext = name.toLowerCase().split('.').pop();
  return ext === 'pdf' ? 'pdf' : ext === 'txt' ? 'txt' : 'docx';
}

export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(-120);
  return cleaned || 'file';
}
