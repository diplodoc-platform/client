import {createElement} from 'react';

import type {ArticleGalleryLoader} from '../model/gallery';

export const loadArticleGallery: ArticleGalleryLoader = async () => {
    const {Gallery} = await import('./gallery-component');

    return function ArticleGallery({contentSelector}) {
        return createElement(Gallery, {contentSelector});
    };
};
