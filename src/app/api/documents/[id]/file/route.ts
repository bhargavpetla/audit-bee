import { requireUser } from '@/lib/server/auth';
import { HttpError, route } from '@/lib/server/http';
import { streamBlob } from '@/lib/server/blob';
import { loadVisibleDocument } from '@/lib/server/documents';

type Params = { params: Promise<{ id: string }> };

const TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  txt: 'text/plain; charset=utf-8',
};

/**
 * The original evidence file, for desk review. Served from here rather than
 * from its Blob URL so only people who may see the document can open it.
 */
export const GET = route(async (request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const { doc } = await loadVisibleDocument(user, id);

  const result = await streamBlob(doc.blob_url);
  if (!result || result.statusCode !== 200) {
    throw new HttpError(404, 'The original file is no longer in storage.');
  }

  const download = new URL(request.url).searchParams.has('download');
  const encoded = encodeURIComponent(doc.name);
  return new Response(result.stream, {
    headers: {
      'Content-Type': TYPES[doc.type] || 'application/octet-stream',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename*=UTF-8''${encoded}`,
      'Cache-Control': 'private, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
