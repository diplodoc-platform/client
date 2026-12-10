import {describe, expect, it, vi} from 'vitest';

import {SerializeStateStream} from './serialize-state-stream';

const encoder = new TextEncoder();
const state = {id: 'diplodoc-app-state', content: '{"ready":true}'};

async function transform(chunks: Uint8Array[], getState = () => state) {
    const source = new ReadableStream<Uint8Array>({
        start(controller) {
            chunks.forEach((chunk) => controller.enqueue(chunk));
            controller.close();
        },
    });

    return new Response(source.pipeThrough(new SerializeStateStream({getState}))).text();
}

describe('SerializeStateStream', () => {
    it('places state before the final tags at every byte boundary', async () => {
        const html = '<html><body>Документация 🦕</body></html>';
        const bytes = encoder.encode(html);

        for (let boundary = 1; boundary < bytes.length; boundary++) {
            const result = await transform([bytes.slice(0, boundary), bytes.slice(boundary)]);

            expect(result).toBe(
                '<html><body>Документация 🦕<script type="application/json" id="diplodoc-app-state">{"ready":true}</script></body></html>',
            );
        }
    });

    it('preserves matching text inside scripts and reads state after all chunks', async () => {
        const html =
            '<html><body><script>const text = "</body></html>";</script>done</body></html>';
        const getState = vi.fn(() => state);
        const result = await transform([encoder.encode(html)], getState);

        expect(result).toContain('<script>const text = "</body></html>";</script>done<script');
        expect(getState).toHaveBeenCalledOnce();
    });

    it('passes through a stream unchanged when state is not requested', async () => {
        const source = new ReadableStream<Uint8Array>({
            start(controller) {
                controller.enqueue(encoder.encode('fragment 🦕'));
                controller.close();
            },
        });
        const result = await new Response(source.pipeThrough(new SerializeStateStream())).text();

        expect(result).toBe('fragment 🦕');
    });
});
