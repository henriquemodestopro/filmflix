import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';

type Log = { id: number; actor_id: string | null; action: string; entity_type: string | null; entity_id: string | null; created_at: string };

export default async function AuditAdmin() {
  const { sb } = await adminReader();
  const { data } = sb ? await sb.from('admin_audit_logs').select('*').order('created_at', { ascending: false }).limit(200) : { data: [] };
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Auditoria</h1>
      <Table
        head={['Quando', 'Ator', 'Ação', 'Entidade', 'ID']}
        rows={((data ?? []) as Log[]).map((l) => [l.created_at.slice(0, 19), l.actor_id?.slice(0, 8) ?? '—', l.action, l.entity_type, l.entity_id])}
      />
    </div>
  );
}
