import {describe, expect, it} from 'vitest';

import {prepareDocumentStream} from './prepare-document-stream';
import {SerializeStateStream} from './serialize-state-stream';

describe('prepareDocumentStream', () => {
    it('keeps router bootstrap and state inside a streamed document across chunk boundaries', async () => {
        const nonce = 'test&nonce';
        const {bootstrapScriptContent, movePostamble, postambleId} = prepareDocumentStream({nonce});
        const prefix = '<html><head></head><body><script>const text = "</body></html>";</script>';
        const router = `<script nonce="test&amp;nonce">window.data = "${'x'.repeat(12_000)}";</script>`;
        const late = '<article>Late content</article>';
        const raw =
            prefix +
            `<template id="${postambleId}"></template></body></html>` +
            router +
            `<script nonce="test&amp;nonce">${bootstrapScriptContent}</script>` +
            late;
        const encoder = new TextEncoder();
        const stream = new ReadableStream<Uint8Array>({
            start(controller) {
                for (let i = 0; i < raw.length; i += 37) {
                    controller.enqueue(encoder.encode(raw.slice(i, i + 37)));
                }
                controller.close();
            },
        });
        const html = await new Response(
            stream.pipeThrough(movePostamble).pipeThrough(
                new SerializeStateStream({
                    nonce,
                    getState: () => ({id: 'state', content: '{}'}),
                }),
            ),
        ).text();

        expect(html).toBe(
            prefix +
                router +
                late +
                '<script type="application/json" id="state" nonce="test&amp;nonce">{}</script></body></html>',
        );
    });
});
