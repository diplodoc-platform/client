import {createElement} from 'react';

import type {ArticleGalleryLoader} from '../model/gallery';

export const loadArticleGallery: ArticleGalleryLoader = async () => {
    const {Gallery} = await import('@diplodoc/components');

    return function ArticleGallery({contentSelector}) {
        return createElement(Gallery, {contentSelector});
    };
};
