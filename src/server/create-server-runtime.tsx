import type {ReactElement} from 'react';

import {createRoutes} from '@/client/app/routes';
import type {ApplicationRuntime} from '@/client/app/lib/application';
import {
    RouterProvider,
    createStaticHandler,
    createStaticRouter,
    isRouteErrorResponse,
} from '@/client/shared/libs/router';
import {PageSourceError, canTransferPageQuery} from '@/client/entities/page';
import type {Manifest} from '@/client/shared/types';
import {TransferStorage} from '@/client/shared/libs/transfer-storage';
import {
    type QueryClient,
    QueryClientProvider,
    createQueryClient,
    defaultShouldDehydrateQuery,
    dehydrate,
} from '@/client/shared/libs/query';
import {
    manifestStateKey,
    routerStateKey,
    transferManifest,
} from '@/client/app/model/application-state';
import {queryStateKey} from '@/client/app/model/query-state';
import {resolvePageService} from '@/client/app/lib/page-routing';

export interface InitializedServerApplication {
    element: ReactElement;
    statusCode: number;
    headers?: Headers;
}

export interface ServerRuntime extends ApplicationRuntime<InitializedServerApplication | Response> {
    readonly signal: AbortSignal;
    serializeState(): string;
}

export interface CreateServerRuntimeOptions {
    manifest: Manifest;
    request: Request;
    queryClient?: QueryClient;
    /** Carry successful route data in the application JSON for hosts with a strict script CSP. */
    transferRouterState?: boolean;
}

export function createServerRuntime(options: CreateServerRuntimeOptions): ServerRuntime {
    const {manifest, request} = options;
    const transferStorage = new TransferStorage();
    let queryClient = options.queryClient;

    transferStorage.set(manifestStateKey, transferManifest(manifest));

    return {
        signal: request.signal,
        transferredState: transferStorage,
        serializeState() {
            if (queryClient) {
                const shouldDehydrateQuery =
                    queryClient.getDefaultOptions().dehydrate?.shouldDehydrateQuery ??
                    defaultShouldDehydrateQuery;

                transferStorage.set(
                    queryStateKey,
                    dehydrate(queryClient, {
                        shouldDehydrateQuery: (query) =>
                            shouldDehydrateQuery(query) && canTransferPageQuery(query),
                    }),
                );
            }

            return transferStorage.serialize();
        },
        async initialize(applicationOptions) {
            const pageService = resolvePageService(applicationOptions.scope);
            queryClient ??= pageService ? createQueryClient() : undefined;

            const routes = createRoutes({
                ...applicationOptions,
                manifest,
                queryClient,
                origin: new URL(request.url).origin,
            });
            const {dataRoutes, query} = createStaticHandler(routes);
            const context = await query(request);

            if (context instanceof Response) {
                return context;
            }

            for (const error of Object.values(context.errors ?? {})) {
                if (error instanceof PageSourceError) {
                    throw error.cause;
                }

                if (!isRouteErrorResponse(error)) {
                    throw error;
                }
            }

            // React Router owns error serialization. Only transfer ordinary page data.
            const transferRouterState = options.transferRouterState && !context.errors;
            if (transferRouterState) {
                transferStorage.set(routerStateKey, {
                    loaderData: context.loaderData,
                    actionData: context.actionData,
                    errors: null,
                });
            }

            const router = createStaticRouter(dataRoutes, context);
            const element = (
                <RouterProvider
                    context={context}
                    hydrate={!transferRouterState}
                    router={router}
                    nonce={applicationOptions.nonce}
                />
            );

            return {
                element: queryClient ? (
                    <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
                ) : (
                    element
                ),
                statusCode: context.statusCode,
                headers: pageService ? context.loaderHeaders[pageService.id] : undefined,
            };
        },
    };
}
