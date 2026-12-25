import type {Manifest} from '@diplodoc/client';
import {createServerRuntime, renderToStreamApplication} from '@diplodoc/client/server';
import type {ArticlePageData} from '@diplodoc/client/ui';

import {bootstrap, routing} from './application.js';

const page: ArticlePageData = {
    article: {
        id: 'installed-archive',
        title: 'Installed archive',
        html: '<h1 id="archive">Installed archive</h1>',
        headings: [{id: 'archive', text: 'Installed archive', href: '#archive', level: 1}],
        metadata: {title: 'Installed package metadata'},
    },
    navigation: {
        activeItemId: 'current',
        items: [
            {id: 'current', href: '/', text: 'Installed archive'},
            {id: 'next', href: '/next', text: 'Next article'},
        ],
    },
};

export function render(manifest: Manifest): Promise<Response> {
    const runtime = createServerRuntime({request: new Request('http://localhost/'), manifest});

    return renderToStreamApplication(bootstrap, {
        runtime,
        providers: [
            routing.provideDataSource({load: () => Promise.resolve({kind: 'page', data: page})}),
        ],
        createErrorResponse(error) {
            throw error;
        },
    });
}
