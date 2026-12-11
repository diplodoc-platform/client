import type {ArticleMetadata as ArticleMetadataValue} from '@/client/entities/article/model/types';
import {ArticleMetadata} from '@/client/entities/article/ui/article-metadata';
import type {PageResult, PageService} from '@/client/entities/page';
import type {QueryClient} from '@/client/shared/libs/query';
import {
    isRouteErrorResponse,
    useLocation,
    useMatches,
    usePageRouterError,
    useRouteLoaderData,
} from '@/client/shared/libs/router';

import {usePageErrorTitle} from './page-error';

function readArticleMetadata(page: unknown): ArticleMetadataValue | undefined {
    if (!page || typeof page !== 'object' || !('article' in page)) return undefined;

    const article = page.article;
    if (
        !article ||
        typeof article !== 'object' ||
        !('id' in article) ||
        typeof article.id !== 'string' ||
        !('html' in article) ||
        typeof article.html !== 'string' ||
        !('metadata' in article)
    ) {
        return undefined;
    }

    const metadata = article.metadata;
    if (
        metadata &&
        typeof metadata === 'object' &&
        'title' in metadata &&
        typeof metadata.title === 'string'
    ) {
        return metadata as ArticleMetadataValue;
    }

    return undefined;
}

export function PageHeadMetadata({
    service,
    queryClient,
    origin,
}: {
    service: PageService;
    queryClient: QueryClient;
    origin: string;
}) {
    const {pathname, search} = useLocation();
    const matches = useMatches();
    const loaded = useRouteLoaderData(service.id) === null;
    const pageMatch = matches.find(({id}) => id === service.id);
    const matchError = usePageRouterError();
    const error = matchError?.error;
    const errorTitle = usePageErrorTitle(isRouteErrorResponse(error) ? error.status : 500);

    if (matchError) return <title>{errorTitle}</title>;
    if (!pageMatch || !loaded) return null;

    // The loader has already filled this cache. Preserve its keys and avoid
    // another data request or a second copy of the page in router state.
    const request = service.resolveRequest({
        url: new URL(pathname + search, origin),
        params: pageMatch.params,
    });
    const {queryKey} = service.queryOptions(request);
    const result = queryClient.getQueryData<PageResult<unknown>>(queryKey);
    const metadata = result?.kind === 'page' ? readArticleMetadata(result.data) : undefined;

    return metadata ? <ArticleMetadata metadata={metadata} /> : null;
}
