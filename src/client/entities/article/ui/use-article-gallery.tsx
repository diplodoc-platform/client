import {type RefObject, useEffect, useState} from 'react';

import type {ArticleGallery, ArticleGalleryLoader} from '../model/gallery';

import styles from './article.module.css';

export function useArticleGallery(
    container: RefObject<HTMLElement>,
    articleId: string,
    content: string | object,
    loadGallery?: ArticleGalleryLoader,
) {
    const [gallery, setGallery] = useState<{
        loader: ArticleGalleryLoader;
        Component: ArticleGallery;
    }>();
    const Gallery = gallery?.loader === loadGallery ? gallery?.Component : undefined;

    useEffect(() => {
        if (!loadGallery || Gallery || !container.current?.querySelector('img, svg')) {
            return undefined;
        }

        // The article itself remains usable while this optional interaction loads.
        // Hosts can defer their interaction-ready signal until its effects commit.
        const element = container.current;
        element.setAttribute('data-article-gallery-pending', '');

        let active = true;
        loadGallery().then(
            (GalleryComponent) => {
                if (active) {
                    setGallery({loader: loadGallery, Component: GalleryComponent});
                }
            },
            (error: unknown) => {
                if (active) {
                    element.removeAttribute('data-article-gallery-pending');
                    console.warn('Article gallery could not load', error);
                }
            },
        );

        return () => {
            active = false;
            element.removeAttribute('data-article-gallery-pending');
        };
    }, [container, loadGallery, Gallery, content]);

    return {
        galleryClassName: Gallery ? styles.gallery : undefined,
        gallery: Gallery && <Gallery key={articleId} contentSelector="[data-article-content]" />,
    };
}
