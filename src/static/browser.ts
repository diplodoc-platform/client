import {createBrowserRuntime} from '../client';
import {hydrateRoot} from 'react-dom/client';
import '@diplodoc/transform/runtime/base';
import '@diplodoc/transform/runtime/yfm-only';
import '@diplodoc/cut-extension/runtime';
// Bind tabs to the server-rendered controls before the first interaction.
import '@diplodoc/tabs-extension/runtime';

import './styles.css';
import {bootstrap, staticDocumentKey, staticRouting} from './application';
import {browserArticleCache} from './static-content';
import {watchEntry} from './watch';

async function hydrate() {
    try {
        const runtime = createBrowserRuntime({queryClient: browserArticleCache()});
        const options = runtime.transferredState.get(staticDocumentKey);
        if (options?.watchUrl) {
            watchEntry(options.watchUrl);
        }

        const {element} = await bootstrap({
            runtime,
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

        hydrateRoot(document, element);
    } catch (error) {
        window.reportError(error);
    }
}

// eslint-disable-next-line no-void -- Keep Vite's browser targets without top-level await. hydrate reports failures.
void hydrate();
