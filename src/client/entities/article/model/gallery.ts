import type {ComponentType} from 'react';

export type ArticleGallery = ComponentType<{contentSelector: string}>;
export type ArticleGalleryLoader = () => Promise<ArticleGallery>;
