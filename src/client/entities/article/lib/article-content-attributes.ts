import type {MouseEvent} from 'react';

export type ArticleLinkHandler = (
    href: string,
    event: MouseEvent<HTMLElement>,
    anchor: HTMLAnchorElement,
) => void;

interface ContentOptions {
    articleId: string;
    ready: boolean;
    onLinkClick?: ArticleLinkHandler;
    kind?: 'leading' | 'constructor';
}

export function articleContentAttributes({articleId, ready, onLinkClick, kind}: ContentOptions) {
    // The container is not a control. Native links dispatch the same click for
    // mouse and keyboard activation, including when a link wraps other markup.
    function onClick(event: MouseEvent<HTMLElement>) {
        const anchor =
            event.target instanceof Element
                ? event.target.closest<HTMLAnchorElement>('a[href]')
                : null;

        if (anchor && event.currentTarget.contains(anchor)) {
            onLinkClick?.(anchor.href, event, anchor);
        }
    }

    return {
        'data-article-content': '',
        'data-structured-page': kind,
        'data-article-id': articleId,
        'data-article-ready': ready ? 'true' : undefined,
        onClick,
    };
}
