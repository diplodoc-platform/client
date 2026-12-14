import type {StaticPage, StaticPublication, StaticRenderInput} from './types';

import {createServerRuntime, renderToStreamApplication} from '../server';

import {bootstrap, staticDocumentKey, staticRouting} from './application';
import {prepareStaticPage, supportsNavigation} from './layout';
import {type StaticManifest, createStaticManifests, resolveStaticManifest} from './manifest';
import {staticArticleCache} from './static-content';

export type {
    StaticArticleSource,
    StaticDocumentOptions,
    StaticPage,
    StaticPublication,
    StaticRenderInput,
} from './types';
export type {StaticFeatureOptions} from './features';
export type {StaticResources} from './manifest';
export {createStaticManifests, type StaticManifest};
export {isStandardNavigation} from '../client/standard';
export {prepareStructuredPage} from '../client/ui';

export interface StaticRenderer {
    readonly articleStylesheets: readonly string[];
    supportsNavigation(options: {pdfPage?: boolean}): boolean;
    render(input: StaticRenderInput): Promise<string>;
}

/** Bind a single browser bundle to a publication. Each render still has its own SSR runtime. */
export function createStaticRenderer(bundle: StaticManifest, base: string): StaticRenderer {
    const manifests = createStaticManifests(bundle, base);
    const articleStylesheets = manifests.article.styles.flatMap(({href}) => (href ? [href] : []));

    function render(input: StaticRenderInput): Promise<string> {
        if ('source' in input) {
            const {resources, search, ...document} = input.document;
            const manifest = resolveStaticManifest(
                manifests,
                input.source.structuredPage,
                resources?.searchScript && !supportsNavigation(document)
                    ? {...resources, searchScript: undefined}
                    : resources,
            );

            return renderStaticPage({
                ...input,
                document: {
                    ...document,
                    manifest,
                    ...(resources?.pageConstructorScript && {pageConstructor: true}),
                    search,
                },
            });
        }

        const {resources, ...document} = input.document;
        const manifest = resolveStaticManifest(manifests, undefined, resources);

        return renderStaticPage({nonce: input.nonce, document: {...document, manifest}});
    }

    return {render, articleStylesheets, supportsNavigation};
}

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
