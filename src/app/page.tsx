import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

/** Send each person to their own starting point */
export default async function Home() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  redirect(user.role === 'admin' ? '/admin' : '/work');
}
