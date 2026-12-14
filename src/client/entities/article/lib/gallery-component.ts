// Keep the lazy entry limited to Gallery. Loading the entire Components namespace
// creates a cycle between the Leading and shared controls chunks during SSR.
export {Gallery} from '@diplodoc/components';
