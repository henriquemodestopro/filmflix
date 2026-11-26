import { TitlePage, titleMetadata, type TitleRouteProps } from '@/features/title/TitlePage';

export const revalidate = 21600;

export function generateStaticParams() {
  return [];
}

export function generateMetadata(props: TitleRouteProps) {
  return titleMetadata('movie', props);
}

export default function MoviePage(props: TitleRouteProps) {
  return <TitlePage type="movie" {...props} />;
}
