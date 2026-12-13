import '@diplodoc/tabs-extension/runtime/styles.css';

import {useContext, useEffect, useMemo, useRef, useState} from 'react';

import {useApplicationDocument} from '@/client/shared/libs/application-document';
import {ThemeContext} from '@/client/shared/uikit';
import {loadTabsRuntime, useDiplodocTabs} from '@/client/shared/libs/tabs';

import {type ArticleLinkHandler, articleContentAttributes} from '../lib/article-content-attributes';
import {revealHashTarget} from '../lib/reveal-hash-target';
import type {ArticleGallery, ArticleGalleryLoader} from '../model/gallery';

import styles from './article.module.css';

export interface ArticleContentProps {
    /** Prepared and sanitized HTML, owned by the data source. */
    html: string;
    /** Sanitized inline HTML extracted from the source heading. */
    headingHtml?: string;
    articleId: string;
    galleryEnabled?: boolean;
    textSize?: 's' | 'm' | 'l';
    loadGallery?: ArticleGalleryLoader;
    navigationKey?: string;
    hash?: string;
    onLinkClick?: ArticleLinkHandler;
    /** Runs the host interaction on the committed article, including query-only navigation. */
    onContentMount?: (container: HTMLElement) => void;
}

function preparedArticleHtml(body: string, heading?: string) {
    return heading ? `<h1 class="dc-doc-page__title">${heading}</h1>\n${body}` : body;
}

export function ArticleContent(props: ArticleContentProps) {
    const {
        html: body,
        headingHtml,
        articleId,
        galleryEnabled = true,
        textSize = 'm',
        loadGallery,
        navigationKey = articleId,
        hash = '',
        onLinkClick,
        onContentMount,
    } = props;
    const {nonce} = useApplicationDocument();
    const theme = useContext(ThemeContext)?.themeValue;
    const dark = theme === 'dark' || theme === 'dark-hc';
    const container = useRef<HTMLDivElement>(null);
    // Keep React from replacing runtime-mutated HTML during readiness/hash state updates.
    const html = preparedArticleHtml(body, headingHtml);
    const preparedMarkup = useMemo(() => ({__html: html}), [html]);
    const [activation, setActivation] = useState<{
        html: string;
        navigationKey: string;
        hash: string;
    }>();
    const [runtimeError, setRuntimeError] = useState<unknown>();
    const [gallery, setGallery] = useState<{
        loader: ArticleGalleryLoader;
        Component: ArticleGallery;
    }>();
    const Gallery = gallery?.loader === loadGallery ? gallery?.Component : undefined;
    const {
        configure,
        getTabsFromLocalStorage,
        getTabsFromSearchQuery,
        onPageChanged,
        restoreTabs,
        selectTabById,
    } = useDiplodocTabs();

    useEffect(() => {
        let active = true;

        loadTabsRuntime()
            .then(() => {
                if (!active || !container.current) {
                    return;
                }

                let savedTabs: ReturnType<typeof getTabsFromLocalStorage> | undefined;
                try {
                    savedTabs = getTabsFromLocalStorage();
                } catch (error) {
                    if (!(error instanceof DOMException && error.name === 'SecurityError')) {
                        throw error;
                    }
                }

                configure({
                    saveTabsToLocalStorage: savedTabs !== undefined,
                    saveTabsToQueryStateMode: 'page',
                });
                onPageChanged();
                restoreTabs({...savedTabs, ...getTabsFromSearchQuery()});
                revealHashTarget(container.current, hash, selectTabById);
                setActivation({html, navigationKey, hash});
            })
            .catch((error: unknown) => {
                if (active) {
                    setRuntimeError(() => error);
                }
            });

        return () => {
            active = false;
        };
    }, [
        html,
        navigationKey,
        hash,
        configure,
        getTabsFromLocalStorage,
        getTabsFromSearchQuery,
        onPageChanged,
        restoreTabs,
        selectTabById,
    ]);

    useEffect(() => {
        if (
            !loadGallery ||
            !galleryEnabled ||
            Gallery ||
            !container.current?.querySelector('img, svg')
        ) {
            return;
        }

        let active = true;
        loadGallery().then(
            (GalleryComponent) => {
                if (active) {
                    setGallery({loader: loadGallery, Component: GalleryComponent});
                }
            },
            (error: unknown) => {
                if (active) {
                    console.warn('Article gallery could not load', error);
                }
            },
        );

        return () => {
            active = false;
        };
    }, [loadGallery, galleryEnabled, Gallery, html]);

    useEffect(() => {
        const nodes = Array.from(
            container.current?.querySelectorAll<HTMLElement>('.yfm-latex') ?? [],
        );
        if (!nodes.length) {
            return;
        }

        const controller = new AbortController();
        import('../lib/render-latex')
            .then(({renderLatex}) => renderLatex(nodes, controller.signal))
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    console.warn('Article LaTeX could not render', error);
                }
            });

        return () => controller.abort();
    }, [html, navigationKey]);

    useEffect(() => {
        const nodes = Array.from(
            container.current?.querySelectorAll<HTMLElement>('.mermaid[data-content]') ?? [],
        );
        if (!nodes.length) return;

        const controller = new AbortController();
        import('../lib/render-mermaid')
            .then(({renderMermaid}) => renderMermaid(nodes, dark, nonce, controller.signal))
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    console.warn('Article Mermaid could not render', error);
                }
            });

        return () => controller.abort();
    }, [html, navigationKey, dark, nonce]);

    useEffect(() => {
        if (container.current) onContentMount?.(container.current);
    }, [html, navigationKey, onContentMount]);

    if (runtimeError) {
        throw runtimeError;
    }

    const ready =
        activation?.html === html &&
        activation.navigationKey === navigationKey &&
        activation.hash === hash;

    return (
        <>
            <div
                ref={container}
                className={[
                    'yfm dc-doc-page__body',
                    `dc-doc-page__body_text-size_${textSize}`,
                    loadGallery && galleryEnabled && Gallery && styles.gallery,
                ]
                    .filter(Boolean)
                    .join(' ')}
                {...articleContentAttributes({articleId, ready, onLinkClick})}
                // The source owns transformation and sanitization; this is the prepared-HTML boundary.
                dangerouslySetInnerHTML={preparedMarkup}
            />
            {loadGallery && galleryEnabled && Gallery && (
                <Gallery key={articleId} contentSelector="[data-article-content]" />
            )}
        </>
    );
}
