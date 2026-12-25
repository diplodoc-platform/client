import type {StaticManifest, StaticRenderInput} from '@diplodoc/client/static';

import {
    createStaticManifests,
    createStaticRenderer,
    renderStaticPage,
} from '@diplodoc/client/static';

const bundle: StaticManifest = {
    entry: 'client.js',
    css: ['client.css'],
    async: [],
    styles: {article: ['client.css'], leading: [], constructor: []},
};
const document = {lang: 'en', direction: 'ltr', baseHref: '/'} as const;
const input: StaticRenderInput = {
    source: {path: 'index.html', html: '<p>Guide</p>', metadata: {title: 'Guide'}},
    document: {
        ...document,
        features: {
            analytics: {metrika: [{id: 42, params: {trackLinks: true}}]},
            tocLabel: {title: 'Preview', theme: 'info'},
        },
        resources: {scripts: [{position: 'head', src: 'project.js'}]},
    },
};

const renderer = createStaticRenderer(bundle, '/static/');
export const article: Promise<string> = renderer.render(input);
export const search: Promise<string> = renderer.render({
    document: {
        ...document,
        searchPage: true,
        search: {provider: 'local', link: 'search.html', worker: 'worker.js', api: 'index.js'},
    },
});
export const page: Promise<string> = renderStaticPage({
    document: {...document, manifest: createStaticManifests(bundle, '/static/').article},
});
