import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/server/auth';
import { UserProvider } from '@/components/app/UserContext';
import TopBar from '@/components/app/TopBar';

export const dynamic = 'force-dynamic';

/** Every signed-in page: the session is checked here, on the server */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  return (
    <UserProvider user={user}>
      <a
        href="#main"
        className="absolute left-4 -top-12 z-[200] px-4 py-2.5 rounded-full bg-ink text-white font-semibold focus:top-4 transition-all"
      >
        Skip to content
      </a>
      <div className="min-h-screen flex flex-col">
        <TopBar />
        <main id="main" className="flex-1 min-h-0 flex flex-col">
          {children}
        </main>
      </div>
    </UserProvider>
  );
}
