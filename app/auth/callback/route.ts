import { NextResponse, type NextRequest } from 'next/server';
import { getServerSupabase } from '@/lib/supabase/server';
import { safeInternalPath } from '@/utils/url';

/** Troca o código (PKCE) por sessão — confirmação de e-mail, OAuth e recuperação de senha. */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const next = safeInternalPath(req.nextUrl.searchParams.get('next'), '/');
  const supabase = await getServerSupabase();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, req.nextUrl.origin));
  }
  return NextResponse.redirect(new URL(`${next.split('?')[0]}?auth_error=1`, req.nextUrl.origin));
}
