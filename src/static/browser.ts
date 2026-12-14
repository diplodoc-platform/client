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

const runtime = createBrowserRuntime({queryClient: browserArticleCache()});
const options = runtime.transferredState.get(staticDocumentKey);
if (options?.watchUrl) {
    watchEntry(options.watchUrl);
}

bootstrap({
    runtime,
    providers: options?.searchPage
        ? []
        : [
              staticRouting.provideDataSource({
                  load() {
                      throw new Error('Static pages require their transferred data on hydration');
                  },
              }),
          ],
})
    .then(({element}) => hydrateRoot(document, element))
    .catch((error: unknown) => window.reportError(error));
