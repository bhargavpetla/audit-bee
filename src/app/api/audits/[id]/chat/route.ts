import { Content } from '@google/generative-ai';
import { query, SCHEMA } from '@/lib/server/db';
import { requireUser } from '@/lib/server/auth';
import { assertUuid, HttpError, readJson, route } from '@/lib/server/http';
import {
  applyChecklist,
  ChecklistUpdate,
  documentApplies,
  getAccess,
  loadAudit,
  loadDocuments,
  logActivity,
  markInProgress,
  requireSection,
} from '@/lib/server/audits';
import { getModel } from '@/lib/gemini';
import { buildPrompt } from '@/lib/prompt-builder';
import { UploadedDocument } from '@/lib/types';

export const maxDuration = 300;

type Params = { params: Promise<{ id: string }> };

const CHECKLIST = /<!--CHECKLIST_UPDATE:([\s\S]*?)-->/;
const HISTORY_LIMIT = 12;

/**
 * Ask about, or analyse, one section. Everything the model sees comes from
 * the database (the guide, this section's evidence, the thread so far), never
 * from the browser, and verdicts are written here, inside this section only.
 *
 * The answer streams back as plain text; the stored assistant message's id is
 * in the X-Message-Id header so a follow-up pass can append to it.
 */
export const POST = route(async (request: Request, { params }: Params) => {
  const user = await requireUser();
  const { id } = await params;
  const audit = await loadAudit(id, { withRawText: true });
  const access = await getAccess(user, audit);

  const body = await readJson<{
    sectionId?: string;
    thread?: string;
    message?: string;
    history?: 'thread' | 'none';
    visible?: boolean;
    appendTo?: string;
  }>(request);

  const sectionId = String(body.sectionId || '');
  const thread = String(body.thread || sectionId);
  const message = String(body.message || '').trim().slice(0, 20_000);
  requireSection(access, audit.sections, sectionId);
  requireSection(access, audit.sections, thread);
  if (!message) throw new HttpError(400, 'Type a question first.');

  // --- evidence that applies to this section ---
  const docs = (await loadDocuments(audit.id, { withText: true })).filter((d) =>
    documentApplies(audit.sections, d.section_id, sectionId)
  );
  const documents: UploadedDocument[] = docs.map((d) => ({
    id: d.id,
    name: d.name,
    type: d.type,
    extractedText: d.extracted_text || '',
    uploadedAt: new Date(d.uploaded_at).toISOString(),
  }));

  // --- the conversation so far on this section ---
  let history: Content[] = [];
  if (body.history !== 'none') {
    const rows = await query<{ role: 'user' | 'assistant'; content: string }>(
      `select role, content from (
         select role, content, created_at, id from ${SCHEMA}.messages
          where audit_id = $1 and thread = $2 and section_id = $3 and visible and content <> ''
          order by created_at desc, id desc limit $4
       ) recent order by created_at, id`,
      [audit.id, thread, sectionId, HISTORY_LIMIT]
    );
    history = toGeminiHistory(rows);
  }

  // --- where the answer is stored ---
  let assistantId: string;
  let prefix = '';
  if (body.appendTo) {
    assertUuid(body.appendTo, 'message');
    const rows = await query<{ id: string; content: string }>(
      `select id, content from ${SCHEMA}.messages
        where id = $1 and audit_id = $2 and thread = $3 and role = 'assistant'`,
      [body.appendTo, audit.id, thread]
    );
    if (!rows[0]) throw new HttpError(404, 'The message to continue was not found.');
    assistantId = rows[0].id;
    prefix = rows[0].content ? `${rows[0].content}\n\n` : '';
  }

  await query(
    `insert into ${SCHEMA}.messages (audit_id, thread, section_id, user_id, role, content, visible)
     values ($1, $2, $3, $4, 'user', $5, $6)`,
    [audit.id, thread, sectionId, user.id, message, body.visible !== false]
  );
  if (!body.appendTo) {
    const rows = await query<{ id: string }>(
      `insert into ${SCHEMA}.messages (audit_id, thread, section_id, user_id, role, content)
       values ($1, $2, $3, null, 'assistant', '') returning id`,
      [audit.id, thread, sectionId]
    );
    assistantId = rows[0].id;
  }

  const { systemInstruction, userContent } = buildPrompt(
    sectionId,
    documents,
    message,
    audit.raw_text,
    audit.sections,
    audit.guide_title
  );

  const chat = getModel().startChat({
    // SDK types require 'role' but the API must not receive it for system_instruction
    systemInstruction: { parts: [{ text: systemInstruction }] } as Content,
    history,
  });

  let result;
  try {
    result = await chat.sendMessageStream(userContent);
  } catch (err) {
    console.error('[Audit Bee] model request failed', err);
    await saveAssistant(assistantId!, prefix + '_The assistant could not be reached. Try again in a moment._');
    throw new HttpError(502, 'The assistant could not be reached. Try again in a moment.');
  }

  const encoder = new TextEncoder();
  let cancelled = false;

  const stream = new ReadableStream({
    async start(controller) {
      let full = '';
      let failed = false;
      try {
        for await (const chunk of result.stream) {
          if (cancelled || request.signal.aborted) {
            cancelled = true;
            break;
          }
          const text = chunk.text();
          if (!text) continue;
          full += text;
          try {
            controller.enqueue(encoder.encode(text));
          } catch {
            cancelled = true;
            break;
          }
        }
      } catch (err) {
        console.error('[Audit Bee] stream error', err);
        failed = true;
      }

      // Store what came back, and the verdicts in it, before the stream ends,
      // so the browser's refresh right after sees them
      let tally = { total: 0, provided: 0, partial: 0, missing: 0, notChecked: 0 };
      let verdictsChanged = false;
      const match = full.match(CHECKLIST);
      if (match && !cancelled) {
        try {
          const parsed = JSON.parse(match[1].trim()) as { items?: ChecklistUpdate[] };
          if (Array.isArray(parsed.items) && parsed.items.length > 0) {
            tally = await applyChecklist(audit.id, audit.sections, sectionId, parsed.items, user.id);
            verdictsChanged = true;
          }
        } catch (err) {
          console.error('[Audit Bee] checklist update unreadable', err);
        }
      }

      const clean = full.replace(/<!--CHECKLIST_UPDATE:[\s\S]*?-->/g, '').trim();
      const suffix = cancelled
        ? '\n\n_Stopped by the auditor._'
        : failed
          ? '\n\n_The response was cut off. Try again._'
          : '';
      await saveAssistant(assistantId!, prefix + clean + suffix);
      await Promise.all([
        markInProgress(audit.id, audit.sections, sectionId, {
          reopen: verdictsChanged && user.role !== 'admin',
        }),
        logActivity(audit.id, user.id, 'analysis', { sectionId, ...tally }),
      ]);

      if (failed) {
        try {
          controller.enqueue(
            encoder.encode('\n\nAn error occurred while generating the response. Please try again.')
          );
        } catch {}
      }
      try {
        controller.close();
      } catch {}
    },
    cancel() {
      cancelled = true;
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Message-Id': assistantId!,
    },
  });
});

async function saveAssistant(id: string, content: string) {
  await query(`update ${SCHEMA}.messages set content = $2 where id = $1`, [id, content]).catch(
    (err) => console.error('[Audit Bee] could not save the reply', err)
  );
}

/** Gemini wants history to open with the user and alternate turns */
function toGeminiHistory(rows: { role: 'user' | 'assistant'; content: string }[]): Content[] {
  const out: Content[] = [];
  for (const r of rows) {
    const role = r.role === 'user' ? 'user' : 'model';
    if (out.length === 0 && role === 'model') continue;
    const last = out[out.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text: r.content });
    } else {
      out.push({ role, parts: [{ text: r.content }] });
    }
  }
  // The new message is the user's turn, so history must end on the model's
  if (out.length > 0 && out[out.length - 1].role === 'user') out.pop();
  return out;
}
