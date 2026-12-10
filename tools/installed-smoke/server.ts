import type {Manifest} from '@diplodoc/client';
import {createServerRuntime, renderToStreamApplication} from '@diplodoc/client/server';

import {bootstrap} from './application.js';

export function render(manifest: Manifest): Promise<Response> {
    const runtime = createServerRuntime({request: new Request('http://localhost/'), manifest});

    return renderToStreamApplication(bootstrap, {
        runtime,
        createErrorResponse(error) {
            throw error;
        },
    });
}
