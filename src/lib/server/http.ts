import 'server-only';
import { NextResponse } from 'next/server';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

/**
 * Wrap a route handler so a thrown HttpError becomes a clean JSON error, and
 * anything unexpected is logged and reported without leaking internals.
 */
export function route<A extends unknown[]>(
  handler: (...args: A) => Promise<Response>
) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      console.error('[Audit Bee]', err);
      return NextResponse.json(
        { error: 'Something went wrong on our side. Try again in a moment.' },
        { status: 500 }
      );
    }
  };
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new HttpError(400, 'The request body was not valid JSON.');
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuid(id: string, what = 'record') {
  if (!UUID.test(id)) throw new HttpError(404, `That ${what} does not exist.`);
}
