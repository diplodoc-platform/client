import {type ReactNode, createElement} from 'react';
import type {RenderToReadableStreamOptions} from 'react-dom/server';
import {renderToReadableStream} from 'react-dom/server.browser';

import {DocumentPostambleContext} from '@/client/shared/libs/document-postamble-context';

import {prepareDocumentStream} from './prepare-document-stream';
import {SerializeStateStream, type SerializeStateStreamOptions} from './serialize-state-stream';

export type RenderToStreamOptions = RenderToReadableStreamOptions & SerializeStateStreamOptions;

type ReactReadableStream = ReadableStream<Uint8Array> & {allReady: Promise<void>};

export async function renderToStream(
    children: ReactNode,
    options: RenderToStreamOptions = {},
): Promise<ReactReadableStream> {
    const {getState, signal, ...renderOptions} = options;
    signal?.throwIfAborted();

    const documentStream = getState ? prepareDocumentStream(renderOptions) : undefined;
    const content = documentStream
        ? createElement(
              DocumentPostambleContext.Provider,
              {value: documentStream.postambleId},
              children,
          )
        : children;

    // React 18's Node writer flushes unused bytes when a UTF-8 character does
    // not fit. Its Web Streams writer encodes text before splitting the bytes.
    const cancellation = new AbortController();
    const renderSignal = signal
        ? AbortSignal.any([signal, cancellation.signal])
        : cancellation.signal;
    const shell = renderToReadableStream(content, {
        ...renderOptions,
        signal: renderSignal,
        bootstrapScriptContent:
            documentStream?.bootstrapScriptContent ?? renderOptions.bootstrapScriptContent,
    });

    // React 18 leaves a suspended root's shell pending when aborted.
    const stream = signal ? await waitForShell(shell, signal) : await shell;
    const {allReady} = stream;
    allReady.catch(() => undefined);

    // React 18's own cancel callback tries to flush Suspense into a closed
    // byte controller. Abort the renderer while its controller is still open.
    // Node 24 supports transformer.cancel, which is missing from lib.dom.
    const forward: Transformer<Uint8Array, Uint8Array> & {cancel(reason: unknown): void} = {
        cancel(reason) {
            cancellation.abort(reason);
        },
    };
    const output = stream.pipeThrough(new TransformStream(forward), {preventCancel: true});

    const body = documentStream
        ? output
              .pipeThrough(documentStream.movePostamble)
              .pipeThrough(new SerializeStateStream({getState, nonce: renderOptions.nonce}))
        : output;

    return Object.assign(body, {allReady});
}

function waitForShell<T>(shell: Promise<T>, signal: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
        const onAbort = () => reject(signal.reason);
        signal.addEventListener('abort', onAbort, {once: true});
        shell.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
        if (signal.aborted) {
            onAbort();
        }
    });
}
