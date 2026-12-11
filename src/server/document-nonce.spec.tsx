import {hydrateRoot} from 'react-dom/client';

import {act, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {bootstrapApplication} from '@/client/app/lib/application';
import {createBrowserRuntime} from '@/client/app/lib/browser-runtime';
import {APPLICATION_STATE_ID} from '@/client/app/model/application-state';

import {createServerRuntime} from './create-server-runtime';
import {renderToStreamApplication} from './render';

function App() {
    return (
        <main>
            <h1>Nonce document</h1>
        </main>
    );
}

describe('full document nonce', () => {
    it.each([undefined, 'test-document-nonce'])(
        'keeps every inline script and hydration consistent with nonce %s',
        async (nonce) => {
            window.history.replaceState(null, '', '/nonce-document');
            const server = createServerRuntime({
                request: new Request(window.location.href),
                manifest: {preload: [], styles: [], headScripts: [], bodyScripts: []},
            });
            const response = await renderToStreamApplication(
                (context) => bootstrapApplication(App, {}, context),
                {
                    runtime: server,
                    nonce,
                    createErrorResponse(error) {
                        throw error;
                    },
                },
            );
            const html = await response.text();
            document.open();
            document.write(html);
            document.close();
            const scripts = [...document.querySelectorAll<HTMLScriptElement>('script:not([src])')];

            expect(
                scripts.some((script) =>
                    script.textContent?.includes('__staticRouterHydrationData'),
                ),
            ).toBe(true);
            expect(scripts.some((script) => script.type === 'application/json')).toBe(true);
            for (const script of scripts) {
                expect(script.nonce || undefined).toBe(nonce);
            }
            expect(document.getElementById(APPLICATION_STATE_ID)).toBeInstanceOf(HTMLScriptElement);
            const heading = document.querySelector('h1');
            const errors: unknown[] = [];
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
            const browser = createBrowserRuntime({
                hydrationData: {loaderData: {}, actionData: null, errors: null},
            });
            const application = await bootstrapApplication(App, {}, {runtime: browser});
            let root: ReturnType<typeof hydrateRoot> | undefined;

            try {
                await act(async () => {
                    root = hydrateRoot(document, application.element, {
                        onRecoverableError(error) {
                            errors.push(error);
                        },
                    });
                });
                await waitFor(() => expect(document.querySelector('h1')).toBe(heading));
                expect(errors).toEqual([]);
                // The SSR and hydration checks share context instances in this test's
                // JS realm. React 18 adds a Warning prefix and a stack placeholder.
                expect(
                    consoleError.mock.calls.filter(
                        ([message]) =>
                            !/^(?:Warning: )?Detected multiple renderers concurrently rendering the same context provider\. This is currently unsupported\.(?:%s)?$/u.test(
                                String(message),
                            ),
                    ),
                ).toEqual([]);
                for (const script of document.querySelectorAll<HTMLScriptElement>(
                    'script:not([src])',
                )) {
                    expect(script.nonce || undefined).toBe(nonce);
                }
            } finally {
                await act(async () => root?.unmount());
                browser.dispose();
                consoleError.mockRestore();
            }
        },
    );
});
