import type {StaticPage, StaticPublication, StaticRenderInput} from './types';

import {renderToString} from 'react-dom/server';

import {APPLICATION_STATE_ID} from '../client/app/model/application-state';
import {createServerRuntime, renderToStreamApplication} from '../server';
import {CLOSING_TAGS, serializeStateScript} from '../server/vendors/ssr/serialize-state-stream';

import {bootstrap, staticDocumentKey, staticRouting} from './application';
import {prepareStaticPage, supportsNavigation} from './layout';
import {type StaticManifest, createStaticManifests, resolveStaticManifest} from './manifest';
import {type WriteStaticAsset, createTocPublisher} from './shared-toc';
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

export interface StaticRendererOptions {
    /** Write publication-relative assets atomically. Without this, every page remains standalone. */
    readonly writeAsset?: WriteStaticAsset;
}

export interface StaticRenderer {
    readonly articleStylesheets: readonly string[];
    supportsNavigation(options: {pdfPage?: boolean}): boolean;
    render(input: StaticRenderInput): Promise<string>;
}

/** Bind a single browser bundle to a publication. Each render still has its own SSR runtime. */
export function createStaticRenderer(
    bundle: StaticManifest,
    base: string,
    options: StaticRendererOptions = {},
): StaticRenderer {
    const manifests = createStaticManifests(bundle, base);
    const articleStylesheets = manifests.article.styles.flatMap(({href}) => (href ? [href] : []));

    const publishToc =
        options.writeAsset && createTocPublisher(options.writeAsset, articleStylesheets);

    async function render(input: StaticRenderInput): Promise<string> {
        if ('source' in input) {
            const {resources, search, ...document} = input.document;
            const manifest = resolveStaticManifest(
                manifests,
                input.source.structuredPage,
                resources?.searchScript && !supportsNavigation(document)
                    ? {...resources, searchScript: undefined}
                    : resources,
                input.nonce,
            );

            const shared = await publishToc?.(input);
            if (shared) {
                manifest.bodyScripts.unshift({
                    id: 'diplodoc-toc',
                    src: shared.script,
                    nonce: input.nonce,
                });
            }

            const page = prepareStaticPage({
                ...input,
                source: shared ? {...input.source, toc: undefined} : input.source,
                document: {
                    ...document,
                    manifest,
                    ...(resources?.pageConstructorScript && {pageConstructor: true}),
                    search,
                },
            });
            if (shared && page.data) {
                return renderStaticPage({
                    ...page,
                    data: {
                        ...page.data,
                        navigation: {
                            ...shared.navigation,
                            ...(page.data.navigation.breadcrumbs && {
                                breadcrumbs: page.data.navigation.breadcrumbs,
                            }),
                        },
                    },
                });
            }
            return renderStaticPage(page);
        }

        const {resources, ...document} = input.document;
        const manifest = resolveStaticManifest(manifests, undefined, resources, input.nonce);

        return renderStaticPage({nonce: input.nonce, document: {...document, manifest}});
    }

    return {render, articleStylesheets, supportsNavigation};
}

export async function renderStaticPage(input: StaticPage | StaticPublication): Promise<string> {
    const page = 'source' in input ? prepareStaticPage(input) : input;
    const {manifest, ...document} = page.document;
    const {data} = page;
    const article = data && !data.structuredPage ? data : undefined;
    const runtime = createServerRuntime({
        transferRouterState: true,
        queryClient: article && staticArticleCache(article),
        manifest,
        request: new Request('https://static.invalid/article.html'),
    });
    runtime.transferredState.set(staticDocumentKey, document);

    const context = {
        runtime,
        nonce: page.nonce,
        providers: data
            ? [staticRouting.provideDataSource({load: async () => ({kind: 'page', data})})]
            : [],
    };

    // Ordinary articles have all their data after bootstrap. Structured pages may
    // still suspend while loading a renderer and need the streaming pipeline.
    const result = article
        ? await bootstrap(context)
        : await renderToStreamApplication(bootstrap, {
              ...context,
              createErrorResponse(error) {
                  throw error;
              },
          });

    const status = result instanceof Response ? result.status : result.statusCode;
    if (status !== 200) {
        throw new Error(`Static page rendering failed: HTTP ${status}`);
    }

    if (result instanceof Response) {
        return result.text();
    }

    const html = renderToString(result.element);
    if (!html.endsWith(CLOSING_TAGS)) {
        throw new Error('Expected a complete static document');
    }

    const state = serializeStateScript(
        {id: APPLICATION_STATE_ID, content: runtime.serializeState()},
        page.nonce,
    );
    return '<!DOCTYPE html>' + html.slice(0, -CLOSING_TAGS.length) + state + CLOSING_TAGS;
}
