import {type ComponentType, lazy} from 'react';

import {useIsSSR} from '@/client/shared/hooks';

import type {StructuredPageContentProps} from '../model/structured-page';

export {prepareStructuredPage} from '../model/structured-page';

function pageRenderer<Props extends object>(load: () => Promise<{default: ComponentType<Props>}>) {
    const Lazy = lazy(load);
    let loaded: ComponentType<Props> | undefined;

    return {
        async preload() {
            loaded = (await load()).default;
        },
        get Component() {
            return loaded ?? Lazy;
        },
    };
}

const leading = pageRenderer(() => import('./leading-content'));
const constructorPage = pageRenderer(() => import('./constructor-content'));

// React 18 cannot hydrate the following navigation while an earlier sibling
// suspends. Load only the renderer identified by the server before hydrateRoot.
// Ordinary articles and subsequent SPA navigations keep lazy loading.
export async function preloadStructuredPage() {
    if (typeof document === 'undefined') return;

    const root = document.querySelector<HTMLElement>(
        '[data-article-content][data-structured-page]',
    );
    const kind = root?.dataset.structuredPage;

    if (kind === 'leading') await leading.preload();
    if (kind === 'constructor') await constructorPage.preload();
}

export function StructuredPageContent({
    page,
    articleId,
    pathname,
    onLinkClick,
}: StructuredPageContentProps) {
    const isServer = useIsSSR();
    const LeadingContent = leading.Component;
    const ConstructorContent = constructorPage.Component;

    return (
        <div
            data-article-content=""
            data-structured-page={page.kind}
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
