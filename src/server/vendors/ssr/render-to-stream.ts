import type {ReactNode} from 'react';
import {
    type ReactDOMServerReadableStream,
    type RenderToReadableStreamOptions,
    renderToReadableStream,
} from 'react-dom/server';

import {SerializeStateStream, type SerializeStateStreamOptions} from './serialize-state-stream';

export type RenderToStreamOptions = RenderToReadableStreamOptions & SerializeStateStreamOptions;

export async function renderToStream(
    children: ReactNode,
    options: RenderToStreamOptions = {},
): Promise<ReactDOMServerReadableStream> {
    const {getState, ...renderOptions} = options;
    const stream = await renderToReadableStream(children, renderOptions);
    const transformStream = new SerializeStateStream({
        getState,
        nonce: renderOptions.nonce,
    });
    const result = stream.pipeThrough(transformStream) as ReactDOMServerReadableStream;

    result.allReady = stream.allReady;

    return result;
}
