import {Suspense} from 'react';

import {describe, expect, it, vi} from 'vitest';

import {renderToStream} from './render-to-stream';

function suspend() {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    let ready = false;

    return {
        Child() {
            if (!ready) {
                throw pending;
            }
            return <article>late content</article>;
        },
        resume() {
            ready = true;
            release();
        },
    };
}

describe('renderToStream', () => {
    it.each(['Светлая', '漢字', '🌍'])(
        'preserves %s across UTF-8 buffer boundaries',
        async (word) => {
            // Leave one byte before React 18's 2 KiB Node buffer boundary.
            const prefix = 'a'.repeat(630);
            const text = 'b'.repeat(127) + word;
            const stream = await renderToStream(
                <div>
                    <b>{prefix}</b>
                    <b>{prefix}</b>
                    <b>{prefix}</b>
                    <em>{text}</em>
                </div>,
            );

            expect(await new Response(stream).text()).toBe(
                `<div>${`<b>${prefix}</b>`.repeat(3)}<em>${text}</em></div>`,
            );
        },
    );

    it('sends the shell before Suspense resolves and then writes state after the late content', async () => {
        const {Child, resume} = suspend();
        const nonce = 'stream-test';
        const getState = vi.fn(() => ({id: 'state', content: '{"ready":true}'}));
        const stream = await renderToStream(
            <html>
                <head />
                <body>
                    <h1>early shell</h1>
                    <Suspense fallback="waiting">
                        <Child />
                    </Suspense>
                </body>
            </html>,
            {getState, nonce, bootstrapScriptContent: 'window.started = true;'},
        );
        const reader = stream.getReader();
        const decoder = new TextDecoder();
        const first = await reader.read();
        const shell = decoder.decode(first.value, {stream: true});
        expect(shell).toContain('<h1>early shell</h1>');
        expect(shell).not.toContain('</body></html>');
        expect(shell).not.toContain('late content');
        expect(getState).not.toHaveBeenCalled();

        resume();
        await stream.allReady;
        let rest = '';
        for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
            rest += decoder.decode(chunk.value, {stream: true});
        }
        const html = shell + rest + decoder.decode();

        expect(html).toContain(`<script nonce="${nonce}">window.started = true;</script>`);
        expect(html).toContain('<article>late content</article>');
        expect(html).toContain(`<script nonce="${nonce}">function $RC`);
        expect(html).not.toContain('/*diplodoc-');
        expect(html.match(/<\/body><\/html>/g)).toHaveLength(1);
        expect(html).toContain(`<script type="application/json" id="state" nonce="${nonce}">`);
        expect(html.endsWith('{"ready":true}</script></body></html>')).toBe(true);
        expect(getState).toHaveBeenCalledOnce();
    });

    it('rejects with the caller reason when an unresolved root is aborted', async () => {
        let entered!: () => void;
        const started = new Promise<void>((resolve) => {
            entered = resolve;
        });
        const pending = new Promise<void>(() => {
            // The root remains suspended until cancellation.
        });
        const WaitForRoot = () => {
            entered();
            throw pending;
        };
        const control = new AbortController();
        const reason = new Error('request disconnected');
        const render = renderToStream(<WaitForRoot />, {signal: control.signal});
        const result = expect(render).rejects.toBe(reason);

        await started;
        control.abort(reason);
        await result;
    });

    it('keeps the Suspense fallback and the nonce when interrupted after the shell', async () => {
        const {Child} = suspend();
        const control = new AbortController();
        const reason = new Error('render deadline');
        const onError = vi.fn();
        const stream = await renderToStream(
            <html>
                <head />
                <body>
                    <Suspense fallback="waiting">
                        <Child />
                    </Suspense>
                </body>
            </html>,
            {
                getState: () => ({id: 'state', content: '{}'}),
                nonce: 'abort-nonce',
                signal: control.signal,
                onError,
            },
        );
        const result = new Response(stream).text();

        control.abort(reason);
        await stream.allReady;
        const html = await result;

        expect(onError).toHaveBeenCalledWith(reason);
        expect(html).toContain('waiting');
        expect(html).not.toContain('late content');
        expect(html).toContain('<script nonce="abort-nonce">function $RX');
        expect(html.match(/<\/body><\/html>/g)).toHaveLength(1);
    });

    it('aborts pending React work when the reader cancels', async () => {
        const {Child} = suspend();
        const onError = vi.fn();
        const stream = await renderToStream(
            <html>
                <head />
                <body>
                    <Suspense fallback="waiting">
                        <Child />
                    </Suspense>
                </body>
            </html>,
            {getState: () => ({id: 'state', content: '{}'}), onError},
        );
        const reader = stream.getReader();
        expect((await reader.read()).done).toBe(false);
        const reason = new Error('client disconnected');
        await reader.cancel(reason);

        await vi.waitFor(() => expect(onError).toHaveBeenCalledOnce());
        expect(onError).toHaveBeenCalledWith(reason);
    });
});
