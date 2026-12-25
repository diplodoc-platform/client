import '@gravity-ui/uikit/styles/styles.css';

import {createBrowserRuntime} from '@diplodoc/client';
import {hydrateRoot} from 'react-dom/client';

import {bootstrap, routing} from './application.js';

const runtime = createBrowserRuntime();
const {element} = await bootstrap({
    runtime,
    providers: [
        routing.provideDataSource({
            load() {
                throw new Error('Hydration must reuse the article transferred by the server');
            },
        }),
    ],
});

hydrateRoot(document, element);
