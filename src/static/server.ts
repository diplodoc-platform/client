import type {StaticPage, StaticPublication} from './types';

import {createServerRuntime, renderToStreamApplication} from '../server';

import {bootstrap, staticDocumentKey, staticRouting} from './application';
import {prepareStaticPage} from './layout';
import {staticArticleCache} from './static-content';

export type {
    StaticArticleSource,
    StaticDocumentOptions,
    StaticPage,
    StaticPublication,
} from './types';
export {createStaticManifests, type StaticManifest} from './manifest';
export {isStandardNavigation} from '../client/standard';
export {prepareStructuredPage} from '../client/ui';

export async function renderStaticPage(input: StaticPage | StaticPublication): Promise<string> {
    const page = 'source' in input ? prepareStaticPage(input) : input;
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
