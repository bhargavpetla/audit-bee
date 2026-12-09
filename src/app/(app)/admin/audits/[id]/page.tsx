import AuditAdmin from '@/components/admin/AuditAdmin';

export default async function AuditAdminPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  return <AuditAdmin auditId={id} initialTab={tab === 'assign' ? 'assign' : 'progress'} />;
}
