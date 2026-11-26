import { makeEntityPage } from '@/features/catalog/entity-page';

const { generateMetadata, Page } = makeEntityPage('genre');
export { generateMetadata };
export default Page;
