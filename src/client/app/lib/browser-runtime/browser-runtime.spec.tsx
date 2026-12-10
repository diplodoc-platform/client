import {describe, expect, it, vi} from 'vitest';

import {createTransferredStateKey} from '@/client/shared/libs/transfer-storage';

import {createBrowserRuntime} from './browser-runtime';

import {APPLICATION_STATE_ID} from '../../model/application-state';

vi.mock('../../routes', () => ({createRoutes: vi.fn()}));

vi.mock('@/client/shared/libs/router', () => ({
    createBrowserRouter: vi.fn(),
    RouterProvider: vi.fn(),
}));

describe('createBrowserRuntime', () => {
    it('restores transferred state from the application state element', () => {
        const stateElement = document.createElement('script');
        stateElement.id = APPLICATION_STATE_ID;
        stateElement.type = 'application/json';
        stateElement.textContent = '{"internal.user":{"login":"test-user"}}';
        document.body.append(stateElement);

        const runtime = createBrowserRuntime();
        const userKey = createTransferredStateKey<{login: string}>('internal.user');

        expect(runtime.transferredState.get(userKey)).toEqual({login: 'test-user'});
    });
});
