import {afterEach, describe, expect, it, vi} from 'vitest';

import {createTransferredStateKey} from '@/client/shared/libs/transfer-storage';

import {bootstrapApplication} from '../application';
import {createRoutes} from '../../routes';
import {createBrowserRuntime} from './browser-runtime';

import {APPLICATION_STATE_ID} from '../../model/application-state';

vi.mock('../../routes', () => ({createRoutes: vi.fn()}));

vi.mock('@/client/shared/libs/router', () => ({
    createBrowserRouter: vi.fn(),
    RouterProvider: vi.fn(),
}));

describe('createBrowserRuntime', () => {
    afterEach(() => {
        document.body.replaceChildren();
        vi.clearAllMocks();
    });

    it.each([
        '',
        '<article><h2 id="diplodoc-app-state">Example</h2></article>',
        '<div id="diplodoc-app-state">{"document.preview":{"title":"Content"}}</div>',
        '<script id="diplodoc-app-state" type="application/json" nonce="earlier">{}</script>',
    ])('reads both the state and nonce from the document script after %s', async (article) => {
        document.body.innerHTML = article;
        const stateElement = document.createElement('script');
        stateElement.id = APPLICATION_STATE_ID;
        stateElement.type = 'application/json';
        stateElement.nonce = 'from-server';
        stateElement.textContent = '{"document.preview":{"title":"Guide"}}';
        document.body.append(stateElement);

        const runtime = createBrowserRuntime();
        const previewKey = createTransferredStateKey<{title: string}>('document.preview');

        expect(runtime.transferredState.get(previewKey)).toEqual({title: 'Guide'});
        await bootstrapApplication(() => null, {}, {runtime});
        expect(createRoutes).toHaveBeenCalledWith(expect.objectContaining({nonce: 'from-server'}));
    });

    it('ignores a nested JSON script with the same ID when the application state is absent', () => {
        document.body.innerHTML =
            '<article><script type="application/json" id="diplodoc-app-state">{"preview":true}</script></article>';

        const runtime = createBrowserRuntime();
        expect(runtime.transferredState.get(createTransferredStateKey('preview'))).toBeUndefined();
    });

    it.each(['null', 'true', '42', '"text"', '["item"]'])(
        'ignores a non-record state %s',
        (value) => {
            const script = document.createElement('script');
            script.id = APPLICATION_STATE_ID;
            script.type = 'application/json';
            script.textContent = value;
            document.body.append(script);

            const runtime = createBrowserRuntime();
            expect(runtime.transferredState.get(createTransferredStateKey('0'))).toBeUndefined();
            expect(
                runtime.transferredState.get(createTransferredStateKey('preview')),
            ).toBeUndefined();
        },
    );
});
