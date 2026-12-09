'use client';

import { upload } from '@vercel/blob/client';

/** JSON fetch that turns a server error into a readable Error, and an ended session into sign-in */
export async function api<T = unknown>(
  url: string,
  init: RequestInit & { json?: unknown } = {}
): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(url, {
    ...rest,
    headers: {
      ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...rest.headers,
    },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (res.status === 401 && !url.startsWith('/api/auth/')) {
    window.location.href = `/login?next=${encodeURIComponent(location.pathname + location.search)}`;
    throw new Error('Your session has ended. Sign in again.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

const BLOB_ACCESS = process.env.NEXT_PUBLIC_BLOB_ACCESS === 'private' ? 'private' : 'public';

function slug(name: string) {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^\w.\- ]+/g, '')
    .replace(/\s+/g, '-')
    .slice(-120);
  return cleaned || 'file';
}

/**
 * Upload a file straight from the browser to Blob storage (no 4.5 MB function
 * limit), after the server has checked this person may upload there.
 */
export async function uploadFile(
  file: File,
  target: { kind: 'guide' } | { kind: 'evidence'; auditId: string; sectionId: string },
  onProgress?: (percent: number) => void
): Promise<string> {
  const folder =
    target.kind === 'guide' ? 'auditbee/guides' : `auditbee/audits/${target.auditId}`;
  const blob = await upload(`${folder}/${slug(file.name)}`, file, {
    access: BLOB_ACCESS,
    handleUploadUrl: '/api/blob/upload',
    clientPayload: JSON.stringify(target),
    multipart: file.size > 8 * 1024 * 1024,
    onUploadProgress: onProgress ? (e) => onProgress(e.percentage) : undefined,
  });
  return blob.url;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function timeAgo(iso: string | null): string {
  if (!iso) return 'Not yet';
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} d ago`;
  return new Date(iso).toLocaleDateString();
}

export function formatDate(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isOverdue(due: string | null): boolean {
  if (!due) return false;
  return new Date(`${due}T23:59:59`).getTime() < Date.now();
}
