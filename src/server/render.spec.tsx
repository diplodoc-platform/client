import {Suspense} from 'react';

import {describe, expect, it, vi} from 'vitest';

import {
    type ApplicationBootstrap,
    bootstrapApplication,
    createApplicationToken,
    provide,
    provideFactory,
} from '@/client/app/lib/application';
import {TransferStorage, createTransferredStateKey} from '@/client/shared/libs/transfer-storage';

import {ThrowError} from '../test/throw-error';
import type {ServerRuntime} from './create-server-runtime';
import {renderToStreamApplication} from './render';

import {APPLICATION_STATE_ID} from '@/client/app/model/application-state';

const App = () => null;

describe('renderToStreamApplication', () => {
    it('passes run providers through bootstrap and returns router responses unchanged', async () => {
        const requestToken = createApplicationToken<string>('request');
        const serviceToken = createApplicationToken<string>('service');
        const serializeState = vi.fn(() => 'unused');
        const runtime: ServerRuntime = {
            signal: new AbortController().signal,
            transferredState: new TransferStorage(),
            serializeState,
            initialize(options) {
                expect(options.scope.getOrThrow(serviceToken)).toBe('service-request-value');

                return new Response(null, {
                    headers: {location: '/target'},
                    status: 302,
                });
            },
        };
        const createErrorResponse = vi.fn();
        const bootstrap: ApplicationBootstrap = (context) => {
            return bootstrapApplication(
                App,
                {
                    providers: [
                        provideFactory(serviceToken, (scope) => {
                            return `service-${scope.getOrThrow(requestToken)}`;
                        }),
                    ],
                },
                context,
            );
        };

        const response = await renderToStreamApplication(bootstrap, {
            createErrorResponse,
            runtime,
            providers: [provide(requestToken, 'request-value')],
        });

        expect(response.status).toBe(302);
        expect(response.headers.get('location')).toBe('/target');
        expect(createErrorResponse).not.toHaveBeenCalled();
        expect(serializeState).not.toHaveBeenCalled();
    });

    it('streams the document and serialized runtime state with the host nonce', async () => {
        const runtime: ServerRuntime = {
            signal: new AbortController().signal,
            transferredState: new TransferStorage(),
            serializeState() {
                return '{"requestId":"test"}';
            },
            initialize() {
                return {
                    element: (
                        <html>
                            <head />
                            <body>documentation</body>
                        </html>
                    ),
                    statusCode: 201,
                };
            },
        };
        const createErrorResponse = vi.fn();
        const bootstrap: ApplicationBootstrap = (context) => {
            return bootstrapApplication(App, {}, context);
        };

        const response = await renderToStreamApplication(bootstrap, {
            createErrorResponse,
            runtime,
            nonce: 'host-nonce',
        });
        const content = await response.text();

        expect(response.status).toBe(201);
        expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
        expect(content).toContain('<body>documentation');
        expect(content).toContain(`id="${APPLICATION_STATE_ID}" nonce="host-nonce"`);
        expect(content).toContain('{"requestId":"test"}');
        expect(content).toContain('</body></html>');
        expect(createErrorResponse).not.toHaveBeenCalled();
    });

    it('reports a late state failure without emitting a fake state or a second response', async () => {
        const failure = new Error('transfer failed');
        const onError = vi.fn();
        const createErrorResponse = vi.fn();
        const response = await renderToStreamApplication(
            (context) => bootstrapApplication(App, {}, context),
            {
                runtime: {
                    signal: new AbortController().signal,
                    transferredState: new TransferStorage(),
                    initialize: () => ({
                        element: (
                            <html>
                                <body>Article</body>
                            </html>
                        ),
                        statusCode: 200,
                    }),
                    serializeState() {
                        throw failure;
                    },
                },
                onError,
                createErrorResponse,
            },
        );

        await expect(response.text()).rejects.toBe(failure);
        expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
        expect(createErrorResponse).not.toHaveBeenCalled();
    });

    it('captures state produced after a Suspense boundary completes', async () => {
        const storage = new TransferStorage();
        const lateKey = createTransferredStateKey<string>('late');
        let resolve!: () => void;
        const pending = new Promise<void>((done) => {
            resolve = done;
        });
        let ready = false;
        const LateContent = () => {
            if (!ready) {
                throw pending;
            }

            storage.set(lateKey, 'ready');
            return <article>ready</article>;
        };
        const runtime: ServerRuntime = {
            signal: new AbortController().signal,
            transferredState: storage,
            serializeState: () => storage.serialize(),
            initialize: () => ({
                element: (
                    <html>
                        <head />
                        <body>
                            <Suspense fallback="loading">
                                <LateContent />
                            </Suspense>
                        </body>
                    </html>
                ),
                statusCode: 200,
            }),
        };
        const response = await renderToStreamApplication(
            (context) => bootstrapApplication(App, {}, context),
            {
                runtime,
                nonce: 'stream-nonce',
                createErrorResponse: () => new Response('failed', {status: 500}),
            },
        );
        const content = response.text();
        ready = true;
        resolve();
        const html = await content;

        expect(html).toContain('<article>ready</article>');
        expect(html).toContain(
            `id="${APPLICATION_STATE_ID}" nonce="stream-nonce">{"late":"ready"}</script></body></html>`,
        );
        expect(html.match(/<\/body><\/html>/g)).toHaveLength(1);
    });

    it('returns the host error response when bootstrap fails', async () => {
        const error = new Error('bootstrap failed');
        const errorResponse = new Response('host fallback', {status: 500});
        const createErrorResponse = vi.fn(() => errorResponse);
        const runtime: ServerRuntime = {
            signal: new AbortController().signal,
            transferredState: new TransferStorage(),
            serializeState: vi.fn(),
            initialize: vi.fn(),
        };
        const bootstrap: ApplicationBootstrap = () => {
            throw error;
        };

        const response = await renderToStreamApplication(bootstrap, {
            createErrorResponse,
            runtime,
        });

        expect(response).toBe(errorResponse);
        expect(createErrorResponse).toHaveBeenCalledOnce();
        expect(createErrorResponse).toHaveBeenCalledWith(error);
        expect(runtime.initialize).not.toHaveBeenCalled();
    });

    it('returns the host error response when the server shell fails to render', async () => {
        const error = new Error('shell failed');
        const errorResponse = new Response('host fallback', {status: 500});
        const createErrorResponse = vi.fn(() => errorResponse);
        const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const runtime: ServerRuntime = {
            signal: new AbortController().signal,
            transferredState: new TransferStorage(),
            serializeState: vi.fn(),
            initialize() {
                return {
                    element: <ThrowError error={error} />,
                    statusCode: 200,
                };
            },
        };
        const bootstrap: ApplicationBootstrap = (context) => {
            return bootstrapApplication(App, {}, context);
        };

        try {
            const response = await renderToStreamApplication(bootstrap, {
                createErrorResponse,
                runtime,
            });

            expect(response).toBe(errorResponse);
            expect(createErrorResponse).toHaveBeenCalledOnce();
            expect(createErrorResponse).toHaveBeenCalledWith(error);
        } finally {
            consoleError.mockRestore();
        }
    });
});
