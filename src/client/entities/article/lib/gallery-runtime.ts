import type {ArticleGalleryLoader} from '../model/gallery';

export const loadArticleGallery: ArticleGalleryLoader = async () => {
    const {Gallery} = await import('@diplodoc/components');

    return Gallery;
};
