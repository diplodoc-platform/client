import {PassThrough, Readable} from 'node:stream';

import {type ReactNode, createElement} from 'react';
import {type RenderToPipeableStreamOptions, renderToPipeableStream} from 'react-dom/server';

import {DocumentPostambleContext} from '@/client/shared/libs/document-postamble-context';

import {prepareDocumentStream} from './prepare-document-stream';
import {SerializeStateStream, type SerializeStateStreamOptions} from './serialize-state-stream';

export type RenderToStreamOptions = Omit<
    RenderToPipeableStreamOptions,
    'onAllReady' | 'onShellReady' | 'onShellError'
> &
    SerializeStateStreamOptions & {
        signal?: AbortSignal;
    };

type ReactReadableStream = ReadableStream<Uint8Array> & {allReady: Promise<void>};

export async function renderToStream(
    children: ReactNode,
    options: RenderToStreamOptions = {},
): Promise<ReactReadableStream> {
    const {getState, signal, ...renderOptions} = options;
    signal?.throwIfAborted();

    const documentStream = getState ? prepareDocumentStream(renderOptions) : undefined;
    const stateOptions = {getState, nonce: renderOptions.nonce};
    let resolveAllReady!: () => void;
    let rejectAllReady!: (error: unknown) => void;
    const allReady = new Promise<void>((resolve, reject) => {
        resolveAllReady = resolve;
        rejectAllReady = reject;
    });
    // Most hosts consume only the body. They still receive stream errors without
    // needing to also attach a handler to the independent allReady signal.
    allReady.catch(() => undefined);

    return new Promise((resolve, reject) => {
        let shellReady = false;
        const listener = signal ? new AbortController() : undefined;
        const cleanup = () => listener?.abort();
        const failShell = (error: unknown) => {
            cleanup();
            rejectAllReady(error);
            reject(error);
        };

        const content = documentStream
            ? createElement(
                  DocumentPostambleContext.Provider,
                  {value: documentStream.postambleId},
                  children,
              )
            : children;
        const renderer = renderToPipeableStream(content, {
            ...renderOptions,
            bootstrapScriptContent:
                documentStream?.bootstrapScriptContent ?? renderOptions.bootstrapScriptContent,
            onAllReady: resolveAllReady,
            onShellError: failShell,
            onShellReady() {
                shellReady = true;
                const output = new PassThrough();
                output.once('close', cleanup);
                output.once('error', rejectAllReady);

                const stream = Readable.toWeb(output, {
                    strategy: {
                        highWaterMark: output.readableHighWaterMark,
                        size: (chunk: Uint8Array) => chunk.byteLength,
                    },
                }) as ReadableStream<Uint8Array>;
                const body = documentStream
                    ? stream
                          .pipeThrough(documentStream.movePostamble)
                          .pipeThrough(new SerializeStateStream(stateOptions))
                    : stream;

                renderer.pipe(output);
                resolve(Object.assign(body, {allReady}));
            },
        });

        signal?.addEventListener(
            'abort',
            () => {
                // React 18 does not call onShellError when an unresolved root is aborted.
                if (!shellReady) {
                    failShell(signal.reason);
                }
                renderer.abort(signal.reason);
            },
            {once: true, signal: listener?.signal},
        );
    });
}
