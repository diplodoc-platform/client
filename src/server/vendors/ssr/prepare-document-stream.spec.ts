import {describe, expect, it} from 'vitest';

import {prepareDocumentStream} from './prepare-document-stream';

describe('prepareDocumentStream', () => {
    it('keeps router bootstrap and state inside a streamed document across chunk boundaries', async () => {
        const nonce = 'test&nonce';
        const {bootstrapScriptContent, transformer, postambleId} = prepareDocumentStream({
            nonce,
            getState: () => ({id: 'state', content: '{}'}),
        });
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
        const result = new Response(stream.pipeThrough(new TransformStream(transformer)));

        expect(await result.text()).toBe(
            prefix +
                router +
                late +
                '<script type="application/json" id="state" nonce="test&amp;nonce">{}</script></body></html>',
        );
    });

    it.each(['', '</body></html>'])(
        'preserves a fragment with a split UTF-8 suffix and final tags "%s"',
        async (ending) => {
            const {bootstrapScriptContent, transformer} = prepareDocumentStream({
                getState: async () => ({id: 'test&state', content: '{}'}),
            });
            const marker = `<script>${bootstrapScriptContent}</script>`;
            const bytes = new TextEncoder().encode(`<div>🌍</div>${marker}позже${ending}`);
            const stream = new ReadableStream<Uint8Array>({
                start(controller) {
                    for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
                    controller.close();
                },
            });

            const result = new Response(stream.pipeThrough(new TransformStream(transformer)));
            expect(await result.text()).toBe(
                '<div>🌍</div>позже<script type="application/json" id="test&amp;state">{}</script></body></html>',
            );
        },
    );
});
