import { adminReader } from '@/features/admin/data';
import { Table } from '@/components/admin/Table';
import { setRoleAction } from '@/features/admin/actions';

type Profile = { id: string; display_name: string | null; created_at: string };
type Role = { user_id: string; role: string };

export default async function UsersAdmin() {
  const { sb, readOnly } = await adminReader();
  const [profiles, roles] = sb
    ? await Promise.all([sb.from('profiles').select('id,display_name,created_at').order('created_at', { ascending: false }).limit(200), sb.from('user_roles').select('user_id,role')])
    : [{ data: [] }, { data: [] }];
  const roleMap = new Map<string, string[]>();
  for (const r of (roles.data ?? []) as Role[]) roleMap.set(r.user_id, [...(roleMap.get(r.user_id) ?? []), r.role]);
  const roleForm = (userId: string, role: 'admin' | 'editor', op: 'grant' | 'revoke') => (
    <form action={setRoleAction} className="flex items-center gap-1">
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="op" value={op} />
      <label className="flex items-center gap-1 text-xs"><input type="checkbox" name="confirm" value="yes" required /> confirmar</label>
      <button className="underline" disabled={readOnly}>{op === 'grant' ? `+${role}` : `−${role}`}</button>
    </form>
  );
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Usuários</h1>
      <p className="text-sm text-muted">E-mails não são listados aqui (minimização de dados). Papéis só podem ser concedidos por administradores — usuários não conseguem se autopromover (RLS testado).</p>
      <Table
        head={['ID', 'Nome', 'Criado', 'Papéis', 'Ações']}
        rows={((profiles.data ?? []) as Profile[]).map((p) => {
          const r = roleMap.get(p.id) ?? [];
          return [
            <code key="i" className="text-xs">{p.id.slice(0, 8)}…</code>, p.display_name, p.created_at.slice(0, 10), r.join(', ') || '—',
            <div key="a" className="flex flex-wrap gap-3">
              {roleForm(p.id, 'editor', r.includes('editor') ? 'revoke' : 'grant')}
              {roleForm(p.id, 'admin', r.includes('admin') ? 'revoke' : 'grant')}
            </div>,
          ];
        })}
      />
    </div>
  );
}
