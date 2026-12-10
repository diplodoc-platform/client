import {useCallback, useEffect, useState} from 'react';

import {readHashId} from '@/client/entities/article';
import {type PageRouting, usePage} from '@/client/entities/page';
import {useLocation, useNavigate} from '@/client/shared/libs/router';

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
    /** Lets the host apply its browser-only interactions to the committed article. */
    onContentMount?: (container: HTMLElement, page: ArticlePageData, search: string) => void;
}

export function ArticleRoute<Request>(props: ArticleRouteProps<Request>) {
    const {routing, shouldHandleLink, updateNavigationQuery, tocLabel, miniTocLabel} = props;
    const page = usePage(routing);
    const location = useLocation();
    const navigate = useNavigate();
    const {onContentMount} = props;
    const mountContent = useCallback(
        (container: HTMLElement) => {
            onContentMount?.(container, page, location.search);
        },
        [onContentMount, page, location.search],
    );
    const [activeHeadingId, setActiveHeadingId] = useState<string>();

    useEffect(() => {
        setActiveHeadingId(readHashId(location.hash));
    }, [location.hash, page.article.id]);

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
            onContentMount={onContentMount && mountContent}
        />
    );
}
