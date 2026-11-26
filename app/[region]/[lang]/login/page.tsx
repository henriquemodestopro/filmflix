import type { Metadata } from 'next';
import { resolvePageContext } from '@/lib/request-context';
import { buildMetadata } from '@/lib/seo/metadata';
import { sectionPath } from '@/lib/paths';
import { LoginForm } from '@/components/auth/LoginForm';
import { FilmFlixMark } from '@/components/FilmFlixLogo';

type Props = { params: Promise<{ region: string; lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, region } = await resolvePageContext(params);
  return buildMetadata({ title: t('auth.title'), description: t('meta.description'), path: sectionPath(region.key, 'login'), region, noindex: true });
}

export default async function LoginPage({ params }: Props) {
  const { t } = await resolvePageContext(params);
  return (
    <div className="container-ff grid min-h-[70vh] place-items-center py-10">
      <div className="w-full max-w-md rounded-2xl border border-line bg-bg-2 p-6 md:p-8">
        <FilmFlixMark className="size-10" />
        <h1 className="mb-6 mt-4 text-2xl font-bold">{t('auth.title')}</h1>
        <LoginForm googleEnabled={process.env.NEXT_PUBLIC_AUTH_GOOGLE === 'true'} />
      </div>
    </div>
  );
}
