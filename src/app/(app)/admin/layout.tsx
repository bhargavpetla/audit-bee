import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/server/auth';

/** Admin pages are for admins only; everyone else goes to their own work */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') redirect('/work');
  return <>{children}</>;
}
