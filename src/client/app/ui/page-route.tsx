import {type ComponentType, useEffect} from 'react';

import {type PageErrorDetails, PageProvider, type PageService} from '@/client/entities/page';
import type {QueryClient} from '@/client/shared/libs/query';
import {
    type LoaderFunctionArgs,
    isRouteErrorResponse,
    redirect,
    useRevalidator,
    useRouteError,
} from '@/client/shared/libs/router';

import {PageError} from './page-error';
import {usePageRouteRequest} from './use-page-route-request';

export function createPageLoader(
    service: PageService,
    queryClient: QueryClient,
    getNavigationUrl?: () => URL,
) {
    return async ({request, params}: LoaderFunctionArgs) => {
        const result = await service.load(
            queryClient,
            {url: new URL(request.url), params},
            request.signal,
        );
        request.signal.throwIfAborted();

        if (result.kind === 'redirect') {
            const target = new URL(result.location, request.url);

            if (target.protocol !== 'http:' && target.protocol !== 'https:') {
                throw new TypeError('Page redirects support only HTTP(S) URLs');
            }

            let location = result.location;
            if (result.preserveFragment && !location.includes('#')) {
                const requested = new URL(request.url);
                const navigation = getNavigationUrl?.() ?? requested;
                // A newer navigation may own the router by the time an old source settles.
                if (
                    navigation.origin === requested.origin &&
                    navigation.pathname === requested.pathname &&
                    navigation.search === requested.search
                ) {
                    location += navigation.hash;
                }
            }
            request.signal.throwIfAborted();

            throw redirect(location, {
                status: result.status ?? 302,
                headers: result.headers,
            });
        }

        if (result.kind === 'error') {
            if (!Number.isInteger(result.status) || result.status < 400 || result.status > 599) {
                throw new TypeError('Page errors require an HTTP status between 400 and 599');
            }

            const headers = new Headers(result.headers);
            if (result.details) {
                headers.set('content-type', 'application/json');
                throw new Response(JSON.stringify(result.details), {
                    status: result.status,
                    headers,
                });
            }

            headers.set('content-type', 'text/plain; charset=utf-8');

            throw new Response(result.message, {status: result.status, headers});
        }

        return null;
    };
}

// A background refetch can replace the active page with an error or redirect.
// Let the route loader handle the cached result with the same rules as navigation.
function RevalidatePage() {
    const {revalidate} = useRevalidator();

    useEffect(() => {
        revalidate();
    }, [revalidate]);

    return null;
}

export function PageRoute({
    App,
    service,
    origin,
}: {
    App: ComponentType;
    service: PageService;
    origin: string;
}) {
    const route = usePageRouteRequest(service, origin);
    if (!route) {
        throw new Error('PageRoute requires a matching page route');
    }

    return (
        <PageProvider request={route.request} service={service} fallback={<RevalidatePage />}>
            <App />
        </PageProvider>
    );
}

export function PageRouteError() {
    const error = useRouteError();
    if (!isRouteErrorResponse(error)) {
        return <PageError status={500} message="Unable to load page" />;
    }

    const data: unknown = error.data;
    const message = typeof data === 'string' ? data : undefined;
    const details = data && typeof data === 'object' ? (data as PageErrorDetails) : undefined;

    return <PageError status={error.status} message={message} details={details} />;
}
