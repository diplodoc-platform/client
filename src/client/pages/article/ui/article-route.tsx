import {useCallback} from 'react';

import {type PageRouting, usePage} from '@/client/entities/page';
import {useLocation, useNavigate} from '@/client/shared/libs/router';

import {useActiveHeading} from '@/client/widgets/mini-toc';

import type {ArticlePageData} from '../model/types';
import {ArticlePage, type ArticlePageProps} from './article-page';

export interface ArticleRouteProps<Request> {
    routing: PageRouting<Request, ArticlePageData>;
    /** The host identifies documentation URLs; other links retain native browser behavior. */
    shouldHandleLink: (url: URL) => boolean;
    /** The host may complete the query of an eligible client-side transition. */
    updateNavigationQuery?: (target: URLSearchParams, current: URLSearchParams) => void;
    tocLabel?: string;
    miniTocLabel?: string;
    showLayoutSettings?: boolean;
    structuredPageContent?: ArticlePageProps['structuredPageContent'];
    loadGallery?: ArticlePageProps['loadGallery'];
    mermaidLightTheme?: ArticlePageProps['mermaidLightTheme'];
    stageLabel?: ArticlePageProps['stageLabel'];
    beforeArticle?: ArticlePageProps['beforeArticle'];
    /** Resolve the current document for native fragment links under a shared base. */
    getArticleHref?: (id: string) => string;
    getTagLink?: ArticlePageProps['getTagLink'];
    headingAction?: ArticlePageProps['headingAction'];
    articleByline?: ArticlePageProps['articleByline'];
    feedback?: ArticlePageProps['feedback'];
    /** A host may return a cleanup function for navigation, content replacement or unmount. */
    onContentMount?: (
        container: HTMLElement,
        page: ArticlePageData,
        search: string,
    ) => void | (() => void);
}

export function ArticleRoute<Request>(props: ArticleRouteProps<Request>) {
    const {routing, shouldHandleLink, updateNavigationQuery, tocLabel, miniTocLabel} = props;
    const page = usePage(routing);
    const location = useLocation();
    const navigate = useNavigate();
    const {onContentMount} = props;
    const mountContent = useCallback(
        (container: HTMLElement) => {
            return onContentMount?.(container, page, location.search);
        },
        [onContentMount, page, location.search],
    );
    const activeHeadingId = useActiveHeading(page.article.headings, location.hash);

    const onNavigate: NonNullable<ArticlePageProps['onNavigate']> = (_href, event, anchor) => {
        if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            anchor.hasAttribute('download') ||
            (anchor.target && anchor.target !== '_self')
        ) {
            return;
        }

        const target = new URL(anchor.href);

        // The mini-TOC describes this document, even when the host serves it at a
        // directory URL or without its original file extension. Preserve its query.
        if (
            anchor.dataset.routerShallow !== undefined &&
            target.hash &&
            target.origin === window.location.origin
        ) {
            target.pathname = window.location.pathname;
            target.search = window.location.search;
        }

        if (target.origin !== window.location.origin || !shouldHandleLink(target)) {
            return;
        }

        if (updateNavigationQuery) {
            updateNavigationQuery(target.searchParams, new URLSearchParams(window.location.search));
            if (!shouldHandleLink(target)) return;
        }

        event.preventDefault();
        navigate(target.pathname + target.search + target.hash);
    };

    return (
        <ArticlePage
            {...page}
            pathname={location.pathname}
            structuredPageContent={props.structuredPageContent}
            hash={location.hash}
            navigationKey={location.key}
            activeHeadingId={activeHeadingId}
            onNavigate={onNavigate}
            tocLabel={tocLabel}
            miniTocLabel={miniTocLabel}
            showLayoutSettings={props.showLayoutSettings}
            loadGallery={props.loadGallery}
            mermaidLightTheme={props.mermaidLightTheme}
            stageLabel={props.stageLabel}
            beforeArticle={props.beforeArticle}
            articleHref={props.getArticleHref?.(page.article.id)}
            getTagLink={props.getTagLink}
            headingAction={props.headingAction}
            articleByline={props.articleByline}
            feedback={props.feedback}
            onContentMount={onContentMount && mountContent}
        />
    );
}
