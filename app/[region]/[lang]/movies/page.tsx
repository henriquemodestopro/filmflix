import { makeListingPage } from '@/features/catalog/listing-page';

const { generateMetadata, Page } = makeListingPage('movie');
export { generateMetadata };
export default Page;
