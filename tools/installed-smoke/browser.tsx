import '@gravity-ui/uikit/styles/styles.css';

import {createBrowserRuntime} from '@diplodoc/client';
import {hydrateRoot} from 'react-dom/client';

import {bootstrap} from './application.js';

const runtime = createBrowserRuntime();
const {element} = await bootstrap({runtime});

hydrateRoot(document, element);
