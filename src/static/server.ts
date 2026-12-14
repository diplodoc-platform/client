import type {StaticPage} from './types';

import {createServerRuntime, renderToStreamApplication} from '../server';

import {bootstrap, staticDocumentKey, staticRouting} from './application';
import {staticArticleCache} from './static-content';

export type {StaticDocumentOptions, StaticPage} from './types';
export {createStaticManifests, type StaticManifest} from './manifest';
export {isStandardNavigation} from '../client/standard';
export {prepareStructuredPage} from '../client/ui';

export async function renderStaticPage(page: StaticPage): Promise<string> {
    const {manifest, ...document} = page.document;
    const {data} = page;
    const runtime = createServerRuntime({
        transferRouterState: true,
        queryClient:
            page.staticContent && data && !data.structuredPage
                ? staticArticleCache(data)
                : undefined,
        manifest,
        request: new Request('https://static.invalid/article.html'),
    });
    runtime.transferredState.set(staticDocumentKey, document);

    const response = await renderToStreamApplication(bootstrap, {
        runtime,
        nonce: page.nonce,
        providers: data
            ? [staticRouting.provideDataSource({load: async () => ({kind: 'page', data})})]
            : [],
        createErrorResponse(error) {
            throw error;
        },
    });

    if (response.status !== 200) {
        throw new Error(`Static page rendering failed: HTTP ${response.status}`);
    }

    return response.text();
}
