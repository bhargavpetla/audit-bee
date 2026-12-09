import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/server/auth';
import LoginForm from '@/components/auth/LoginForm';

export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(safeNext(next) || (user.role === 'admin' ? '/admin' : '/work'));

  return (
    <main className="auth">
      <section className="auth-pane">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/logo.svg"
            alt="NSOffice.AI by Network Science"
            width={187}
            height={32}
            className="h-8 w-auto"
          />
          <span className="chip">Audit Bee</span>
        </div>
        <div className="auth-body">
          <p className="eyebrow mb-2">Sign in</p>
          <h1 className="text-[clamp(32px,2.8vw,42px)] leading-[1.06] font-extrabold tracking-[-0.04em] text-ink">
            Welcome back
          </h1>
          <p className="mt-2 text-[15.5px] leading-[1.55] text-muted">
            Sign in to see the audit sections assigned to you and what each one still needs.
          </p>
          <LoginForm next={safeNext(next)} />
          <p className="mt-6 text-[14.5px] text-muted text-center">
            No account yet? Ask your audit lead to add you to the team.
          </p>
        </div>
        <p className="text-[13px] text-muted text-center">Build Your Enterprise Brain. Own Your Context.</p>
      </section>

      <section className="auth-visual" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/auth/hive-hero-1152.webp"
          srcSet="/auth/hive-hero-768.webp 768w, /auth/hive-hero-1152.webp 1152w, /auth/hive-hero-1536.webp 1536w"
          sizes="(max-width: 899px) 100vw, 60vw"
          alt=""
        />
        <div className="auth-visual-copy">
          <h2>Audit-ready. Any audit, any time</h2>
          <p>
            Split the program guide across your team, gather evidence section by section, and see
            every gap before the auditor does. 90% less time assembling evidence and context.
          </p>
        </div>
      </section>
    </main>
  );
}

/** Only follow same-site paths after sign-in */
function safeNext(next?: string): string | undefined {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/login')) return undefined;
  return next;
}
