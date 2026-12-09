import 'server-only';
import { neon, NeonQueryFunction } from '@neondatabase/serverless';
import { hashPassword, MIN_PASSWORD_LENGTH } from './passwords';

/**
 * Everything Audit Bee stores lives in its own Postgres schema. The database
 * may be shared with other apps (it is today: a separate app keeps its own
 * tables in `public`), so nothing here ever reads or writes outside it.
 */
export const SCHEMA = 'auditbee';

let client: NeonQueryFunction<false, false> | null = null;

function getClient() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error('DATABASE_URL is not configured. Add the Neon pooled connection string to .env.local');
    }
    client = neon(url);
  }
  return client;
}

const MIGRATION = [
  `create schema if not exists ${SCHEMA}`,
  `create table if not exists ${SCHEMA}.users (
    id uuid primary key default gen_random_uuid(),
    email text not null unique,
    name text not null,
    role text not null check (role in ('admin','employee')),
    password_hash text not null,
    active boolean not null default true,
    failed_logins int not null default 0,
    locked_until timestamptz,
    created_at timestamptz not null default now(),
    last_seen_at timestamptz
  )`,
  `create table if not exists ${SCHEMA}.sessions (
    id text primary key,
    user_id uuid not null references ${SCHEMA}.users(id) on delete cascade,
    expires_at timestamptz not null,
    created_at timestamptz not null default now()
  )`,
  `create table if not exists ${SCHEMA}.audits (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    guide_title text not null,
    guide_file_name text not null,
    guide_blob_url text,
    raw_text text not null,
    sections jsonb not null,
    total_evidence int not null default 0,
    created_by uuid references ${SCHEMA}.users(id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  )`,
  `create table if not exists ${SCHEMA}.assignments (
    id uuid primary key default gen_random_uuid(),
    audit_id uuid not null references ${SCHEMA}.audits(id) on delete cascade,
    section_id text not null,
    assignee_id uuid not null references ${SCHEMA}.users(id) on delete cascade,
    assigned_by uuid references ${SCHEMA}.users(id) on delete set null,
    instructions text not null default '',
    due_date date,
    status text not null default 'assigned'
      check (status in ('assigned','in_progress','submitted','approved','changes_requested')),
    review_note text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (audit_id, section_id)
  )`,
  `create table if not exists ${SCHEMA}.item_status (
    audit_id uuid not null references ${SCHEMA}.audits(id) on delete cascade,
    item_id text not null,
    status text not null check (status in ('provided','missing','partial','not-checked')),
    ai_notes text,
    attested boolean not null default false,
    auditor_note text,
    updated_by uuid references ${SCHEMA}.users(id) on delete set null,
    updated_at timestamptz not null default now(),
    primary key (audit_id, item_id)
  )`,
  `create table if not exists ${SCHEMA}.documents (
    id uuid primary key default gen_random_uuid(),
    audit_id uuid not null references ${SCHEMA}.audits(id) on delete cascade,
    section_id text not null,
    name text not null,
    type text not null,
    size int not null default 0,
    blob_url text not null,
    extracted_text text not null,
    uploaded_by uuid references ${SCHEMA}.users(id) on delete set null,
    uploaded_at timestamptz not null default now()
  )`,
  `create index if not exists documents_audit_idx on ${SCHEMA}.documents(audit_id)`,
  `create table if not exists ${SCHEMA}.messages (
    id uuid primary key default gen_random_uuid(),
    audit_id uuid not null references ${SCHEMA}.audits(id) on delete cascade,
    thread text not null,
    section_id text not null,
    user_id uuid references ${SCHEMA}.users(id) on delete set null,
    role text not null check (role in ('user','assistant')),
    content text not null default '',
    visible boolean not null default true,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists messages_thread_idx on ${SCHEMA}.messages(audit_id, thread, created_at)`,
  `create table if not exists ${SCHEMA}.activity (
    id bigserial primary key,
    audit_id uuid references ${SCHEMA}.audits(id) on delete cascade,
    user_id uuid references ${SCHEMA}.users(id) on delete set null,
    kind text not null,
    detail jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  )`,
  `create index if not exists activity_audit_idx on ${SCHEMA}.activity(audit_id, created_at desc)`,
];

let ready: Promise<void> | null = null;

/**
 * Create the schema on first use and seed the first admin from ADMIN_EMAIL and
 * ADMIN_PASSWORD. Runs once per server instance; an advisory lock keeps two
 * cold starts from racing each other.
 */
export function ensureSchema(): Promise<void> {
  if (!ready) {
    ready = migrate().catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}

async function migrate() {
  const sql = getClient();
  await sql.transaction((tx) => [
    tx`select pg_advisory_xact_lock(hashtext('auditbee_schema'))`,
    ...MIGRATION.map((stmt) => tx.query(stmt)),
  ]);

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(
      `[Audit Bee] ADMIN_PASSWORD is shorter than ${MIN_PASSWORD_LENGTH} characters; the first admin was not created.`
    );
    return;
  }

  const admins = await sql.query(
    `select 1 from ${SCHEMA}.users where role = 'admin' limit 1`
  );
  if (admins.length > 0) return;

  const hash = await hashPassword(password);
  const name = process.env.ADMIN_NAME?.trim() || 'Audit lead';
  await sql.query(
    `insert into ${SCHEMA}.users (email, name, role, password_hash)
     values ($1, $2, 'admin', $3)
     on conflict (email) do update set role = 'admin'`,
    [email, name, hash]
  );
}

/** Run a parameterised query against the Audit Bee schema */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function query<T = Record<string, any>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensureSchema();
  return (await getClient().query(text, params)) as T[];
}

/** Several statements in one transaction */
export async function transaction(
  statements: { text: string; params?: unknown[] }[]
) {
  await ensureSchema();
  return getClient().transaction((tx) =>
    statements.map((s) => tx.query(s.text, s.params || []))
  );
}
