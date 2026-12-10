import '@diplodoc/tabs-extension/runtime/styles.css';

import {type MouseEvent, useContext, useEffect, useMemo, useRef, useState} from 'react';

import {useApplicationDocument} from '@/client/shared/libs/application-document';
import {ThemeContext} from '@/client/shared/uikit';
import {loadTabsRuntime, useDiplodocTabs} from '@/client/shared/libs/tabs';

import {revealHashTarget} from '../lib/reveal-hash-target';
import type {ArticleGallery, ArticleGalleryLoader} from '../model/gallery';

import styles from './article.module.css';

export type ArticleLinkHandler = (
    href: string,
    event: MouseEvent<HTMLElement>,
    anchor: HTMLAnchorElement,
) => void;

export interface ArticleContentProps {
    /** Prepared and sanitized HTML, owned by the data source. */
    html: string;
    articleId: string;
    galleryEnabled?: boolean;
    loadGallery?: ArticleGalleryLoader;
    navigationKey?: string;
    hash?: string;
    onLinkClick?: ArticleLinkHandler;
    /** Runs the host interaction on the committed article, including query-only navigation. */
    onContentMount?: (container: HTMLElement) => void;
}

export function ArticleContent(props: ArticleContentProps) {
    const {
        html,
        articleId,
        galleryEnabled = true,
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

    function handleClick(event: MouseEvent<HTMLDivElement>) {
        const anchor =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>('a[href]')
                : null;

        if (anchor && container.current?.contains(anchor)) {
            onLinkClick?.(anchor.href, event, anchor);
        }
    }

    return (
        <>
            <div
                ref={container}
                className={
                    loadGallery && galleryEnabled && Gallery ? `yfm ${styles.gallery}` : 'yfm'
                }
                data-article-content=""
                data-article-id={articleId}
                data-article-ready={ready ? 'true' : undefined}
                onClick={handleClick}
                // The source owns transformation and sanitization; this is the prepared-HTML boundary.
                dangerouslySetInnerHTML={preparedMarkup}
            />
            {loadGallery && galleryEnabled && Gallery && (
                <Gallery key={articleId} contentSelector="[data-article-content]" />
            )}
        </>
    );
}
