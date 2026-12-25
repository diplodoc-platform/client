import {APPLICATION_STATE_ID} from '@/client/app/model/application-state';
import type {ApplicationBootstrap, ApplicationProvider} from '@/client/app/lib/application';
import {renderToStream} from '@/server/vendors/ssr';

import type {ServerRuntime} from './create-server-runtime';

export type CreateErrorResponse = (error: unknown) => PromiseLike<Response> | Response;

export interface RenderToStreamApplicationOptions {
    createErrorResponse: CreateErrorResponse;
    runtime: ServerRuntime;
    providers?: readonly ApplicationProvider[];
    nonce?: string;
    /** Report React rendering errors and late state failures, even after headers are sent. */
    onError?: (error: unknown) => void;
}

export async function renderToStreamApplication(
    bootstrap: ApplicationBootstrap,
    options: RenderToStreamApplicationOptions,
): Promise<Response> {
    const {createErrorResponse, nonce, providers, runtime, onError} = options;

    try {
        const initialized = await bootstrap({providers, runtime, nonce});

        if (initialized instanceof Response) {
            return initialized;
        }

        const stream = await renderToStream(initialized.element, {
            signal: runtime.signal,
            nonce,
            onError,
            getState() {
                try {
                    return {content: runtime.serializeState(), id: APPLICATION_STATE_ID};
                } catch (error) {
                    // Once the shell is sent we cannot replace it with an HTTP error page.
                    // Fail the stream instead of hydrating an incomplete document.
                    onError?.(error);
                    throw error;
                }
            },
        });

        const headers = new Headers(initialized.headers);
        headers.set('content-type', 'text/html; charset=utf-8');

        return new Response(stream, {
            headers,
            status: initialized.statusCode,
        });
    } catch (error) {
        return createErrorResponse(error);
    }
}
