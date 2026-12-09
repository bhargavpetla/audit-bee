# Audit Bee

Audit Bee checks audit evidence against a program guide. An admin uploads the guide, splits its sections among the team, and sees how far each person has got. Team members upload evidence for their own sections, have Audit Bee check it against the guide, and submit it for review.

## Who does what

| | Admin | Team member |
|---|---|---|
| Upload a program guide and start an audit | Yes | No |
| Add people, reset passwords, switch accounts off | Yes | No |
| Assign sections, with a due date and a brief | Yes | No |
| See the whole guide, every file and every conversation | Yes | Only their assigned sections |
| Upload evidence and run checks | Any section | Their sections |
| Submit a section for review | No | Yes |
| Approve a section or send it back with a note | Yes | No |
| Build the final report | Yes | No |

The progress view shows each person's checked items, files, checks run and last activity, plus a live activity feed. A section moves from Not started to In progress automatically when work starts on it. If a team member changes the evidence or verdicts of a submitted or approved section, it goes back to In progress and has to be submitted again.

Several people can work at once: verdicts are stored per evidence item, conversations are shared per section, and screens refresh every 15 to 30 seconds.

## Tech stack

- Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, DM Sans
- Neon Postgres for accounts, sessions, audits, assignments, verdicts, conversations and activity
- Vercel Blob for the guide and evidence files, uploaded straight from the browser
- Google Gemini 2.5 Flash for the analysis
- `pdf-parse` and `mammoth` for reading PDF and DOCX files

## Environment variables

| Name | What it is |
|---|---|
| `DATABASE_URL` | Neon connection string |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob store token |
| `GEMINI_API_KEY` | Google Gemini API key |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | The first admin, created on first start when no admin exists yet. The password needs at least 10 characters. |
| `NEXT_PUBLIC_BLOB_ACCESS` | `private` or `public`, matching the Blob store's access setting. Read at build time. |

`DATABASE_URL` and `BLOB_READ_WRITE_TOKEN` are created by Vercel when the Neon database and the Blob store are connected to the project. Never commit `.env` or `.env.local`; both are in `.gitignore`.

## Data

The app has its own Neon database (`audit-bee-db`) and its own private Blob store (`audit-bee-files`), both connected to the `audit-bee` Vercel project. All tables live in the `auditbee` schema, which is created and migrated automatically on first use.

Files are never linked directly: the app streams them through `/api/documents/<id>/file` after checking who is asking.

## Run locally

```bash
npm install
npx vercel env pull .env.local   # the database, Blob and Gemini settings
npm run dev
```

Add `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` and `NEXT_PUBLIC_BLOB_ACCESS=private` to `.env.local` as well; `vercel env pull` keeps them. Local development uses the same database and store as the live site.

Open http://localhost:3000 and sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Add team members under Team; each gets a temporary password to pass on, which they can change after signing in.

## Deploy

1. Set the environment variables above in the Vercel project.
2. Push to the branch Vercel deploys from, or run `npx vercel@latest deploy --prod`.
3. Sign in as the admin from `ADMIN_EMAIL`, then add the team.

## Project structure

```
src/
├── app/
│   ├── login/                 # Sign-in
│   ├── (app)/admin/           # Admin: audits, progress, assigning, team
│   ├── (app)/work/            # Team member: My work
│   ├── (app)/audits/[id]/     # The workspace: evidence, chat, checklist
│   └── api/                   # Auth, users, audits, assignments, documents, chat, report, blob upload
├── components/
│   ├── admin/                 # Admin screens
│   ├── work/                  # My work
│   ├── workspace/             # Workspace shell
│   └── app/                   # Top bar, dialogs, progress bars
├── context/AuditContext.tsx   # Workspace state, loaded from the server
├── middleware.ts              # Sends signed-out visitors to /login
└── lib/
    ├── server/                # Database, sessions, permissions, Blob
    ├── client/                # API and streaming helpers
    ├── sections.ts            # Section tree helpers
    └── prompt-builder.ts      # Analysis prompts
```
