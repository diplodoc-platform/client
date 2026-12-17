import {ArticleMetadata} from '@/client/entities/article/ui/article-metadata';
import type {PageService} from '@/client/entities/page';
import {type QueryClient, useQuery} from '@/client/shared/libs/query';
import {
    isRouteErrorResponse,
    usePageRouterError,
    useRouteLoaderData,
} from '@/client/shared/libs/router';

import {usePageErrorTitle} from './page-error';
import {usePageRouteRequest} from './use-page-route-request';

export function PageHeadMetadata({
    service,
    queryClient,
    origin,
}: {
    service: PageService;
    queryClient: QueryClient;
    origin: string;
}) {
    // A successful loader fills the query cache and returns null. Undefined
    // means there is no completed loader result for this route yet.
    const loaded = useRouteLoaderData(service.id) === null;
    const matchError = usePageRouterError();
    const route = usePageRouteRequest(service, origin, loaded && !matchError);
    const error = matchError?.error;
    const errorTitle = usePageErrorTitle(isRouteErrorResponse(error) ? error.status : 500);

    if (matchError) return <title>{errorTitle}</title>;
    if (!route) return null;

    return <LoadedMetadata service={service} request={route.request} queryClient={queryClient} />;
}

function LoadedMetadata({
    service,
    request,
    queryClient,
}: {
    service: PageService;
    request: unknown;
    queryClient: QueryClient;
}) {
    // Observe the active result without starting another request.
    const {data: result} = useQuery(
        {...service.queryOptions(request), enabled: false},
        queryClient,
    );
    const metadata = result?.kind === 'page' ? service.selectMetadata(result.data) : undefined;

    return metadata ? <ArticleMetadata metadata={metadata} /> : null;
}
