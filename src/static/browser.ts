import {type ReactNode, createElement} from 'react';
import {ArticleTocContext} from '../client/pages/article';
import {useIsSSR} from '../client/shared/hooks';
import type {TocItem} from '../client/ui';
import {createBrowserRuntime} from '../client';
import {hydrateRoot} from 'react-dom/client';
import '@diplodoc/transform/runtime/base';
import '@diplodoc/transform/runtime/yfm-only';
import '@diplodoc/cut-extension/runtime';
// Bind tabs to the server-rendered controls before the first interaction.
import '@diplodoc/tabs-extension/runtime';

import './styles.css';
import {bootstrap, staticDocumentKey, staticRouting} from './application';
import {applyStaticEmbed} from './embed';
import {browserArticleCache} from './static-content';
import {watchEntry} from './watch';

function StaticToc({children, items}: {children?: ReactNode; items: readonly TocItem[]}) {
    // Hydrate the same preview that was sent by the server before switching trees.
    const value = useIsSSR() ? undefined : items;
    return createElement(ArticleTocContext.Provider, {value}, children);
}

async function hydrate() {
    try {
        const runtime = createBrowserRuntime({queryClient: browserArticleCache()});
        const options = runtime.transferredState.get(staticDocumentKey);
        if (options?.watchUrl) {
            watchEntry(options.watchUrl);
        }

        const {element} = await bootstrap({
            runtime,
            // Older manifests may omit the blocking head entry.
            embedded: applyStaticEmbed(window),
            providers: options?.searchPage
                ? []
                : [
                      staticRouting.provideDataSource({
                          load() {
                              throw new Error(
                                  'Static pages require their transferred data on hydration',
                              );
                          },
                      }),
                  ],
        });

        const script = document.querySelector<HTMLScriptElement & {diplodocToc?: TocItem[]}>(
            'body > script#diplodoc-toc[src]',
        );
        const items = script?.diplodocToc;
        hydrateRoot(document, items ? createElement(StaticToc, {items}, element) : element);
    } catch (error) {
        window.reportError(error);
    }
}

// eslint-disable-next-line no-void -- Keep Vite's browser targets without top-level await. hydrate reports failures.
void hydrate();
