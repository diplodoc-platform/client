import {describe, expect, it, vi} from 'vitest';

import {createTransferredStateKey} from '@/client/shared/libs/transfer-storage';

import {createServerRuntime} from './create-server-runtime';

vi.mock('@/client/app/routes', () => ({createRoutes: vi.fn()}));
vi.mock('@/client/shared/libs/router', () => ({
    createStaticHandler: vi.fn(),
    createStaticRouter: vi.fn(),
    RouterProvider: vi.fn(),
}));

const manifest = {
    bodyScripts: [],
    headScripts: [],
    preload: [],
    scripts: [],
    styles: [],
};

describe('createServerRuntime', () => {
    it('serializes values written to transferred state', () => {
        const runtime = createServerRuntime({
            manifest,
            request: new Request('https://docs.example.test'),
        });
        const previewKey = createTransferredStateKey<{title: string}>('document.preview');

        runtime.transferredState.set(previewKey, {title: 'Guide'});

        expect(JSON.parse(runtime.serializeState())).toEqual({
            'application.manifest': manifest,
            'document.preview': {title: 'Guide'},
        });
    });
});
