import {type ComponentType, lazy, useRef} from 'react';

import {articleContentAttributes} from '@/client/entities/article/lib/article-content-attributes';
import {useArticleGallery} from '@/client/entities/article/ui/use-article-gallery';
import {usePreparedMarkdown} from '@/client/entities/article/ui/use-prepared-markdown';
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
    loadGallery,
}: StructuredPageContentProps) {
    const container = useRef<HTMLDivElement>(null);
    const {gallery, galleryClassName} = useArticleGallery(
        container,
        articleId,
        page,
        page.kind === 'constructor' ? loadGallery : undefined,
    );
    usePreparedMarkdown(page.kind === 'constructor' ? container : null, page.data, articleId);
    const isServer = useIsSSR();
    const LeadingContent = leading.Component;
    const ConstructorContent = constructorPage.Component;

    return (
        <>
            <div
                ref={container}
                className={galleryClassName}
                {...articleContentAttributes({
                    articleId,
                    ready: !isServer,
                    onLinkClick,
                    kind: page.kind,
                })}
            >
                {page.kind === 'leading' ? (
                    <LeadingContent data={page.data} pathname={pathname} />
                ) : (
                    <ConstructorContent data={page.data} pathname={pathname} isServer={isServer} />
                )}
            </div>
            {gallery}
        </>
    );
}
