import { makeListingPage } from '@/features/catalog/listing-page';

const { generateMetadata, Page } = makeListingPage('tv');
export { generateMetadata };
export default Page;
