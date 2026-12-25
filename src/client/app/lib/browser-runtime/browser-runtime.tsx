import {TransferStorage} from '@/client/shared/libs/transfer-storage';
import {
    RouterProvider,
    type StaticRouterHydrationData,
    createBrowserRouter,
} from '@/client/shared/libs/router';
import {
    type QueryClient,
    QueryClientProvider,
    createQueryClient,
    hydrate,
} from '@/client/shared/libs/query';

import type {ApplicationRuntime, InitializedApplication} from '../application';
import {
    APPLICATION_STATE_ID,
    manifestStateKey,
    restoreManifest,
    routerStateKey,
} from '../../model/application-state';
import {createRoutes} from '../../routes';
import {queryStateKey} from '../../model/query-state';
import {resolvePageService} from '../page-routing';

export interface CreateBrowserRuntimeOptions {
    hydrationData?: StaticRouterHydrationData;
    queryClient?: QueryClient;
}

export interface BrowserRuntime extends ApplicationRuntime<InitializedApplication> {
    dispose(): void;
}

export function createBrowserRuntime(options: CreateBrowserRuntimeOptions = {}): BrowserRuntime {
    // SSR appends the state directly to the body after the article and host scripts.
    const scripts = document.querySelectorAll<HTMLScriptElement>(
        `body > script[type="application/json"][id="${APPLICATION_STATE_ID}"]`,
    );
    const stateElement = scripts[scripts.length - 1];
    const transferredState = TransferStorage.from(stateElement);
    const nonce = stateElement?.nonce || undefined;

    let router: ReturnType<typeof createBrowserRouter> | undefined;
    let ownedQueryClient: QueryClient | undefined;

    return {
        transferredState,
        dispose() {
            router?.dispose();
            ownedQueryClient?.clear();
        },
        initialize(applicationOptions) {
            const pageService = resolvePageService(applicationOptions.scope);
            const queryClient =
                options.queryClient ?? (pageService ? createQueryClient() : undefined);
            ownedQueryClient = options.queryClient ? undefined : queryClient;
            const queryState = transferredState.get(queryStateKey);

            if (queryClient && queryState) {
                hydrate(queryClient, queryState);
            }

            const runtimeNonce = applicationOptions.nonce ?? nonce;
            const routes = createRoutes({
                ...applicationOptions,
                manifest: restoreManifest(transferredState.get(manifestStateKey), runtimeNonce),
                queryClient,
                nonce: runtimeNonce,
                origin: window.location.origin,
                getNavigationUrl() {
                    const location = router?.state.navigation.location ?? router?.state.location;

                    const url = new URL(window.location.href);
                    if (location) {
                        url.pathname = location.pathname;
                        url.search = location.search;
                        url.hash = location.hash;
                    }

                    return url;
                },
            });
            const hydrationData =
                options.hydrationData ??
                transferredState.get(routerStateKey) ??
                window.__staticRouterHydrationData;
            router = createBrowserRouter(routes, {hydrationData});

            const element = <RouterProvider router={router} />;

            return {
                element: queryClient ? (
                    <QueryClientProvider client={queryClient}>{element}</QueryClientProvider>
                ) : (
                    element
                ),
            };
        },
    };
}
