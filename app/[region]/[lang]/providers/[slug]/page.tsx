import { makeEntityPage } from '@/features/catalog/entity-page';

const { generateMetadata, Page } = makeEntityPage('provider');
export { generateMetadata };
export default Page;
