import { TitlePage, titleMetadata, type TitleRouteProps } from '@/features/title/TitlePage';

export const revalidate = 21600;

export function generateStaticParams() {
  return [];
}

export function generateMetadata(props: TitleRouteProps) {
  return titleMetadata('tv', props);
}

export default function TvShowPage(props: TitleRouteProps) {
  return <TitlePage type="tv" {...props} />;
}
