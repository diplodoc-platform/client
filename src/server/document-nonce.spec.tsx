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
    it.each([
        {nonce: undefined, transferRouterState: false},
        {nonce: 'test-document-nonce', transferRouterState: false},
        {nonce: undefined, transferRouterState: true},
        {nonce: 'test-document-nonce', transferRouterState: true},
    ])(
        'keeps the document and hydration consistent with %o',
        async ({nonce, transferRouterState}) => {
            window.history.replaceState(null, '', '/nonce-document');
            const server = createServerRuntime({
                request: new Request(window.location.href),
                transferRouterState,
                manifest: {
                    preload: [{rel: 'modulepreload', href: '/app-chunk.js'}],
                    styles: [{rel: 'stylesheet', href: '/app.css'}],
                    headScripts: [],
                    bodyScripts: [{type: 'module', src: '/app.js', nonce}],
                },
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
            expect(html.match(/<\/body><\/html>/g)).toHaveLength(1);
            expect(html.endsWith('</script></body></html>')).toBe(true);
            expect(html).not.toContain('diplodoc-postamble-');
            document.open();
            document.write(html);
            document.close();
            const scripts = [...document.querySelectorAll<HTMLScriptElement>('script:not([src])')];

            expect(
                scripts.some((script) =>
                    script.textContent?.includes('__staticRouterHydrationData'),
                ),
            ).toBe(!transferRouterState);
            if (transferRouterState) {
                expect(scripts.every((script) => script.type === 'application/json')).toBe(true);
                expect(html).toContain('"application.router"');
            }
            expect(scripts.some((script) => script.type === 'application/json')).toBe(true);
            for (const script of scripts) {
                expect(script.nonce || undefined).toBe(nonce);
            }
            const state = document.getElementById(APPLICATION_STATE_ID);
            expect(state).toBeInstanceOf(HTMLScriptElement);
            if (nonce) {
                expect(state?.textContent).not.toContain(nonce);
            }
            const heading = document.querySelector('h1');
            const assets = [
                'link[href="/app.css"]',
                'link[href="/app-chunk.js"]',
                'script[src="/app.js"]',
            ].map((selector) => [selector, document.querySelector(selector)] as const);
            for (const [, asset] of assets) expect(asset).not.toBeNull();
            const module = document.querySelector<HTMLScriptElement>('script[src="/app.js"]');
            if (nonce && module) {
                const readAttribute = module.getAttribute.bind(module);
                vi.spyOn(module, 'getAttribute').mockImplementation((name) =>
                    name === 'nonce' ? '' : readAttribute(name),
                );
            }
            const errors: unknown[] = [];
            const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
            const browser = createBrowserRuntime({
                hydrationData: transferRouterState
                    ? undefined
                    : {loaderData: {}, actionData: null, errors: null},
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
                for (const [selector, asset] of assets) {
                    expect(document.querySelector(selector)).toBe(asset);
                }
                expect(module?.nonce).toBe(nonce ?? '');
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
