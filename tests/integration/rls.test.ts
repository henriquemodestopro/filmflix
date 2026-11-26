import { beforeAll, describe, expect, it } from 'vitest';
import type { PGlite } from '@electric-sql/pglite';
import { as, createTestDb } from '../helpers/pg';

const ALICE = '11111111-1111-1111-1111-111111111111';
const BOB = '22222222-2222-2222-2222-222222222222';
const ADMIN = '33333333-3333-3333-3333-333333333333';

let db: PGlite;

beforeAll(async () => {
  db = await createTestDb();
  // Usuários (trigger cria profiles/preferences)
  await db.exec(`insert into auth.users (id, email) values ('${ALICE}','a@test'),('${BOB}','b@test'),('${ADMIN}','admin@test');`);
  // Admin inicial concedido pelo dono do banco (como documentado em SUPABASE_SETUP)
  await db.exec(`insert into public.user_roles (user_id, role) values ('${ADMIN}', 'admin');`);
  // Catálogo: 1 publicado e 1 rascunho, com o MESMO tmdb_id em tipos diferentes (sem colisão)
  await db.exec(`
    insert into public.titles (id, media_type, tmdb_id, original_title, is_published, published_at)
    values ('aaaaaaaa-0000-0000-0000-000000000001','movie',100,'Published Movie',true,now()),
           ('aaaaaaaa-0000-0000-0000-000000000002','tv',100,'Draft Show',false,null);
    insert into public.title_translations (title_id, locale, title, slug)
    values ('aaaaaaaa-0000-0000-0000-000000000001','pt-BR','Filme Publicado','filme-publicado-100'),
           ('aaaaaaaa-0000-0000-0000-000000000002','pt-BR','Série Rascunho','serie-rascunho-100');
    insert into public.articles (id, status, author_name, published_at, reviewed_by)
    values ('bbbbbbbb-0000-0000-0000-000000000001','published','Editor', now() - interval '1 day', '${ADMIN}'),
           ('bbbbbbbb-0000-0000-0000-000000000002','draft','Editor', null, null);
    insert into public.article_translations (article_id, locale, slug, title, body_markdown)
    values ('bbbbbbbb-0000-0000-0000-000000000001','pt-BR','publicado','Publicado','x'),
           ('bbbbbbbb-0000-0000-0000-000000000002','pt-BR','rascunho','Rascunho','y');
    insert into public.site_settings (key, value, is_public) values ('internal.flag', 'true', false);
  `);
}, 120_000);

describe('RLS — anônimo', () => {
  it('vê apenas títulos publicados e suas traduções', async () => {
    const r = await as(db, { role: 'anon' }, () => db.query<{ original_title: string }>('select original_title from public.titles'));
    expect(r.rows.map((x) => x.original_title)).toEqual(['Published Movie']);
    const tr = await as(db, { role: 'anon' }, () => db.query('select slug from public.title_translations'));
    expect(tr.rows).toHaveLength(1);
  });

  it('vê apenas artigos publicados', async () => {
    const r = await as(db, { role: 'anon' }, () => db.query<{ slug: string }>('select slug from public.article_translations'));
    expect(r.rows.map((x) => x.slug)).toEqual(['publicado']);
  });

  it('não lê dados de usuários, papéis, analytics nem configurações privadas', async () => {
    for (const t of ['profiles', 'favorites', 'user_roles', 'search_analytics', 'click_analytics', 'sync_jobs', 'admin_audit_logs']) {
      const r = await as(db, { role: 'anon' }, () => db.query(`select * from public.${t}`));
      expect(r.rows, t).toHaveLength(0);
    }
    const s = await as(db, { role: 'anon' }, () => db.query<{ key: string }>(`select key from public.site_settings`));
    expect(s.rows.map((x) => x.key)).not.toContain('internal.flag');
  });

  it('não escreve no catálogo', async () => {
    await expect(
      as(db, { role: 'anon' }, () => db.query(`insert into public.titles (media_type, tmdb_id, original_title) values ('movie', 5, 'x')`)),
    ).rejects.toThrow();
  });

  it('não pode chamar contadores de analytics diretamente', async () => {
    await expect(as(db, { role: 'anon' }, () => db.query(`select public.increment_search('abc','br',1)`))).rejects.toThrow();
  });
});

describe('RLS — usuário autenticado', () => {
  it('gerencia apenas os próprios favoritos', async () => {
    await as(db, { role: 'authenticated', sub: ALICE }, () =>
      db.query(`insert into public.favorites (user_id, media_type, tmdb_id, title) values ($1,'movie',100,'Filme')`, [ALICE]),
    );
    const own = await as(db, { role: 'authenticated', sub: ALICE }, () => db.query('select * from public.favorites'));
    expect(own.rows).toHaveLength(1);
    const other = await as(db, { role: 'authenticated', sub: BOB }, () => db.query('select * from public.favorites'));
    expect(other.rows).toHaveLength(0);
  });

  it('não insere favoritos em nome de outro usuário', async () => {
    await expect(
      as(db, { role: 'authenticated', sub: BOB }, () =>
        db.query(`insert into public.favorites (user_id, media_type, tmdb_id, title) values ($1,'movie',200,'X')`, [ALICE]),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it('não apaga dados de outro usuário (0 linhas afetadas)', async () => {
    const r = await as(db, { role: 'authenticated', sub: BOB }, () => db.query(`delete from public.favorites where user_id = $1`, [ALICE]));
    expect(r.affectedRows ?? 0).toBe(0);
    const still = await db.query(`select count(*)::int as n from public.favorites where user_id = $1`, [ALICE]);
    expect((still.rows[0] as { n: number }).n).toBe(1);
  });

  it('NÃO consegue se autopromover a admin', async () => {
    await expect(
      as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ALICE])),
    ).rejects.toThrow(/row-level security/);
    const isAdmin = await as(db, { role: 'authenticated', sub: ALICE }, () => db.query<{ a: boolean }>('select public.is_admin() as a'));
    expect(isAdmin.rows[0]?.a).toBe(false);
  });

  it('lê e atualiza apenas o próprio perfil', async () => {
    const r = await as(db, { role: 'authenticated', sub: ALICE }, () => db.query('select id from public.profiles'));
    expect(r.rows).toEqual([{ id: ALICE }]);
    const upd = await as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`update public.profiles set display_name = 'hack' where id = $1`, [BOB]));
    expect(upd.affectedRows ?? 0).toBe(0);
  });

  it('não vê títulos em rascunho nem publica conteúdo', async () => {
    const r = await as(db, { role: 'authenticated', sub: ALICE }, () => db.query('select * from public.titles where not is_published'));
    expect(r.rows).toHaveLength(0);
    const u = await as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`update public.articles set status = 'published'`));
    expect(u.affectedRows ?? 0).toBe(0);
  });
});

describe('RLS — administrador', () => {
  it('vê rascunhos e gerencia papéis', async () => {
    const r = await as(db, { role: 'authenticated', sub: ADMIN }, () => db.query('select * from public.titles'));
    expect(r.rows).toHaveLength(2);
    await as(db, { role: 'authenticated', sub: ADMIN }, () => db.query(`insert into public.user_roles (user_id, role, granted_by) values ($1, 'editor', $2)`, [BOB, ADMIN]));
    const isStaff = await as(db, { role: 'authenticated', sub: BOB }, () => db.query<{ s: boolean }>('select public.is_staff() as s'));
    expect(isStaff.rows[0]?.s).toBe(true);
  });

  it('editor não pode conceder papéis', async () => {
    await expect(
      as(db, { role: 'authenticated', sub: BOB }, () => db.query(`insert into public.user_roles (user_id, role) values ($1, 'admin')`, [ALICE])),
    ).rejects.toThrow(/row-level security/);
  });

  it('não lê favoritos de usuários (dados pessoais isolados até do admin)', async () => {
    const r = await as(db, { role: 'authenticated', sub: ADMIN }, () => db.query('select * from public.favorites'));
    expect(r.rows).toHaveLength(0);
  });
});

describe('Integridade e funções', () => {
  it('impede artigo publicado sem revisão editorial', async () => {
    await expect(db.query(`insert into public.articles (status, published_at) values ('published', now())`)).rejects.toThrow(/check/i);
  });

  it('achata cadeias e bloqueia loops de redirecionamento', async () => {
    await db.query(`insert into public.seo_redirects (from_path, to_path) values ('/br/filmes/a-1', '/br/filmes/b-1')`);
    await db.query(`insert into public.seo_redirects (from_path, to_path) values ('/br/filmes/b-1', '/br/filmes/c-1')`);
    const a = await db.query<{ to_path: string }>(`select to_path from public.seo_redirects where from_path = '/br/filmes/a-1'`);
    expect(a.rows[0]?.to_path).toBe('/br/filmes/c-1');
    await expect(db.query(`insert into public.seo_redirects (from_path, to_path) values ('/br/filmes/c-1', '/br/filmes/a-1')`)).rejects.toThrow(/loop/);
  });

  it('service_role incrementa analytics agregados', async () => {
    await as(db, { role: 'service_role' }, async () => {
      await db.query(`select public.increment_search('interestelar','br',3)`);
      await db.query(`select public.increment_search('interestelar','br',3)`);
    });
    const r = await db.query<{ count: number }>(`select count from public.search_analytics where term = 'interestelar'`);
    expect(r.rows[0]?.count).toBe(2);
  });

  it('lock de sincronização impede execução concorrente', async () => {
    const first = await as(db, { role: 'service_role' }, () => db.query<{ id: string | null }>(`select public.acquire_sync_lock('popular','br',600) as id`));
    expect(first.rows[0]?.id).toBeTruthy();
    const second = await as(db, { role: 'service_role' }, () => db.query<{ id: string | null }>(`select public.acquire_sync_lock('popular','br',600) as id`));
    expect(second.rows[0]?.id).toBeNull();
  });

  it('rejeita chaves de configuração com nome de segredo', async () => {
    await expect(db.query(`insert into public.site_settings (key, value) values ('tmdb.token', '"x"')`)).rejects.toThrow(/check/i);
  });

  it('exclusão do usuário remove dados pessoais em cascata', async () => {
    await db.query(`delete from auth.users where id = $1`, [ALICE]);
    const r = await db.query(`select * from public.favorites where user_id = $1`, [ALICE]);
    expect(r.rows).toHaveLength(0);
    const p = await db.query(`select * from public.profiles where id = $1`, [ALICE]);
    expect(p.rows).toHaveLength(0);
  });
});

describe('RLS — importação OMDb (migration 20261125000005)', () => {
  beforeAll(async () => {
    await db.exec(`
      insert into public.omdb_titles (imdb_id, media_type, title, year, data, is_published, fetched_at)
      values ('tt0000001','movie','Visible',2000,'{}',true,now()), ('tt0000002','tv','Hidden',2001,'{}',false,now());
      insert into public.omdb_import_history (imdb_id, title, action) values ('tt0000001','Visible','imported');
    `);
  });

  it('anônimo lê só títulos publicados e nada do histórico/cota', async () => {
    const r = await as(db, { role: 'anon' }, () => db.query<{ imdb_id: string }>('select imdb_id from public.omdb_titles'));
    expect(r.rows.map((x) => x.imdb_id)).toEqual(['tt0000001']);
    for (const t of ['omdb_import_history', 'api_usage_daily']) {
      const h = await as(db, { role: 'anon' }, () => db.query(`select * from public.${t}`));
      expect(h.rows, t).toHaveLength(0);
    }
  });

  it('usuário comum não grava títulos nem incrementa a cota', async () => {
    await expect(
      as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`insert into public.omdb_titles (imdb_id, media_type, title, data, fetched_at) values ('tt0000003','movie','x','{}',now())`)),
    ).rejects.toThrow();
    await expect(as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`select public.increment_api_usage('omdb', current_date, 1)`))).rejects.toThrow();
    await expect(as(db, { role: 'anon' }, () => db.query(`select public.increment_api_usage('omdb', current_date, 1)`))).rejects.toThrow();
  });

  it('administrador vê ocultos e histórico; chave primária impede duplicado', async () => {
    const r = await as(db, { role: 'authenticated', sub: ADMIN }, () => db.query('select imdb_id from public.omdb_titles'));
    expect(r.rows).toHaveLength(2);
    const h = await as(db, { role: 'authenticated', sub: ADMIN }, () => db.query('select * from public.omdb_import_history'));
    expect(h.rows).toHaveLength(1);
    await expect(db.query(`insert into public.omdb_titles (imdb_id, media_type, title, data, fetched_at) values ('tt0000001','movie','dup','{}',now())`)).rejects.toThrow();
  });

  it('service_role incrementa a cota de forma atômica', async () => {
    await as(db, { role: 'service_role' }, () => db.query(`select public.increment_api_usage('omdb', '2026-11-25', 2)`));
    const r = await as(db, { role: 'service_role' }, () => db.query<{ n: number }>(`select public.increment_api_usage('omdb', '2026-11-25', 3) as n`));
    expect(r.rows[0]!.n).toBe(5);
  });
});

describe('RLS — admin pela sessão, sem chave secreta (migration 20261125000006)', () => {
  const EDITOR = '44444444-4444-4444-4444-444444444444';
  beforeAll(async () => {
    await db.exec(`insert into auth.users (id, email) values ('${EDITOR}','editor@test');
      insert into public.user_roles (user_id, role) values ('${EDITOR}', 'editor');`);
  });

  it('administrador importa, publica e grava histórico/auditoria em seu próprio nome', async () => {
    await as(db, { role: 'authenticated', sub: ADMIN }, async () => {
      await db.query(`insert into public.omdb_titles (imdb_id, media_type, title, data, fetched_at, imported_by) values ('tt0000010','movie','Sessão','{}',now(),'${ADMIN}')`);
      await db.query(`update public.omdb_titles set is_published = false where imdb_id = 'tt0000010'`);
      await db.query(`insert into public.omdb_import_history (imdb_id, title, action, actor_id) values ('tt0000010','Sessão','imported','${ADMIN}')`);
      await db.query(`insert into public.admin_audit_logs (actor_id, action) values ('${ADMIN}', 'omdb.imported')`);
    });
    const r = await db.query<{ is_published: boolean }>(`select is_published from public.omdb_titles where imdb_id = 'tt0000010'`);
    expect(r.rows[0]!.is_published).toBe(false);
  });

  it('histórico não aceita ator diferente do usuário logado nem usuário comum', async () => {
    await expect(as(db, { role: 'authenticated', sub: ADMIN }, () => db.query(`insert into public.omdb_import_history (action, actor_id) values ('imported','${ALICE}')`))).rejects.toThrow();
    await expect(as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`insert into public.omdb_import_history (action, actor_id) values ('imported','${ALICE}')`))).rejects.toThrow();
  });

  it('cota pela sessão: staff incrementa; usuário comum e anônimo não', async () => {
    const r = await as(db, { role: 'authenticated', sub: EDITOR }, () => db.query<{ n: number }>(`select public.staff_increment_api_usage('omdb', '2026-11-26', 4) as n`));
    expect(r.rows[0]!.n).toBe(4);
    await expect(as(db, { role: 'authenticated', sub: ALICE }, () => db.query(`select public.staff_increment_api_usage('omdb', '2026-11-26', 1)`))).rejects.toThrow();
    await expect(as(db, { role: 'anon' }, () => db.query(`select public.staff_increment_api_usage('omdb', '2026-11-26', 1)`))).rejects.toThrow();
    await expect(as(db, { role: 'authenticated', sub: EDITOR }, () => db.query(`select public.staff_increment_api_usage('omdb', '2026-11-26', -5)`))).rejects.toThrow();
  });

  it('contadores, locks e publicação agendada ficam fechados para anon/authenticated', async () => {
    const calls = [
      `select public.increment_search('abc', 'br', 1)`,
      `select public.increment_click('x', 'movie', 1, 'br', 'free', false)`,
      `select public.acquire_sync_lock('popular', 'br', 60)`,
      `select public.publish_scheduled_articles()`,
    ];
    for (const sql of calls) {
      await expect(as(db, { role: 'anon' }, () => db.query(sql)), sql).rejects.toThrow();
      await expect(as(db, { role: 'authenticated', sub: ALICE }, () => db.query(sql)), sql).rejects.toThrow();
    }
  });

  it('editor não gerencia anúncios nem papéis (exclusivo de admin)', async () => {
    await expect(as(db, { role: 'authenticated', sub: EDITOR }, () => db.query(`insert into public.user_roles (user_id, role) values ('${EDITOR}', 'admin')`))).rejects.toThrow();
    await expect(
      as(db, { role: 'authenticated', sub: EDITOR }, () => db.query(`insert into public.advertisements (name, network, placement, status) values ('x','adsense','detail','draft')`)),
    ).rejects.toThrow();
  });

  it('usuário exclui somente a própria conta; anônimo não pode', async () => {
    const TEMP = '55555555-5555-5555-5555-555555555555';
    await db.exec(`insert into auth.users (id, email) values ('${TEMP}','temp@test');`);
    await expect(as(db, { role: 'anon' }, () => db.query(`select public.delete_own_account()`))).rejects.toThrow();
    await as(db, { role: 'authenticated', sub: TEMP }, () => db.query(`select public.delete_own_account()`));
    const left = await db.query(`select id from auth.users where id in ('${TEMP}', '${BOB}')`);
    expect(left.rows).toHaveLength(1);
    const prefs = await db.query(`select 1 from public.user_preferences where user_id = '${TEMP}'`);
    expect(prefs.rows).toHaveLength(0);
  });
});
