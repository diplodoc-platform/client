import {lazy} from 'react';

import {useIsSSR} from '@/client/shared/hooks';

import type {StructuredPageContentProps} from '../model/structured-page';

export {prepareStructuredPage} from '../model/structured-page';

const LeadingContent = lazy(() => import('./leading-content'));
const ConstructorContent = lazy(() => import('./constructor-content'));

export function StructuredPageContent({
    page,
    articleId,
    pathname,
    onLinkClick,
}: StructuredPageContentProps) {
    const isServer = useIsSSR();

    return (
        <div
            data-article-content=""
            data-article-id={articleId}
            data-article-ready={isServer ? undefined : 'true'}
            onClick={(event) => {
                const anchor =
                    event.target instanceof Element
                        ? event.target.closest<HTMLAnchorElement>('a[href]')
                        : null;
                if (anchor && event.currentTarget.contains(anchor))
                    onLinkClick?.(anchor.href, event, anchor);
            }}
        >
            {page.kind === 'leading' ? (
                <LeadingContent data={page.data} pathname={pathname} />
            ) : (
                <ConstructorContent data={page.data} pathname={pathname} isServer={isServer} />
            )}
        </div>
    );
}
