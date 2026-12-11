import type {ComponentType} from 'react';

import type {ApplicationScope} from '@/client/app/lib/application';
import type {RouteObject} from '@/client/shared/libs/router';
import type {Manifest} from '@/client/shared/types';
import type {QueryClient} from '@/client/shared/libs/query';

import {Root} from './ui/root';
import {resolvePageService} from './lib/page-routing';
import {PageHeadMetadata} from './ui/page-head-metadata';
import {PageRoute, PageRouteError, createPageLoader} from './ui/page-route';

export interface CreateRoutesOptions {
    App: ComponentType;
    manifest?: Manifest;
    nonce?: string;
    scope: ApplicationScope;
    queryClient?: QueryClient;
    origin?: string;
    getNavigationUrl?: () => URL;
}

export function createRoutes(options: CreateRoutesOptions): RouteObject[] {
    const {App, manifest, nonce, scope, queryClient, origin} = options;
    const pageService = resolvePageService(scope);

    if (pageService && (!queryClient || !origin)) {
        throw new Error('Page routing requires a QueryClient and URL origin');
    }

    return [
        {
            id: 'root',
            element: (
                <Root
                    manifest={manifest}
                    nonce={nonce}
                    scope={scope}
                    metadata={
                        pageService && queryClient && origin ? (
                            <PageHeadMetadata
                                service={pageService}
                                queryClient={queryClient}
                                origin={origin}
                            />
                        ) : undefined
                    }
                />
            ),
            children: [
                {
                    id: pageService?.id ?? 'viewer',
                    path: pageService?.path ?? '*',
                    element:
                        pageService && origin ? (
                            <PageRoute App={App} service={pageService} origin={origin} />
                        ) : (
                            <App />
                        ),
                    ...(pageService && queryClient
                        ? {
                              loader: createPageLoader(
                                  pageService,
                                  queryClient,
                                  options.getNavigationUrl,
                              ),
                              errorElement: <PageRouteError />,
                              hydrateFallbackElement: <></>,
                          }
                        : {}),
                },
                ...(pageService && pageService.path !== '*'
                    ? [
                          {
                              id: `${pageService.id}.not-found`,
                              path: '*',
                              loader() {
                                  throw new Response('Not Found', {status: 404});
                              },
                              errorElement: <PageRouteError />,
                              hydrateFallbackElement: <></>,
                          },
                      ]
                    : []),
            ],
        },
    ];
}
