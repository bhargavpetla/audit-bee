import Workspace from '@/components/workspace/Workspace';

export default async function WorkspacePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const { id } = await params;
  const { section } = await searchParams;
  return <Workspace auditId={id} initialSection={section || ''} />;
}
