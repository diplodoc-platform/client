import {afterEach, describe, expect, it, vi} from 'vitest';

import {renderMermaid} from './render-mermaid';

vi.mock('@diplodoc/mermaid-extension/runtime', () => ({}));

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('article diagram palette', () => {
    it.each([
        [false, undefined, 'neutral'],
        [false, 'default', 'default'],
        [true, undefined, 'dark'],
        [true, 'default', 'dark'],
    ] as const)(
        'uses the correct palette for dark=%s and lightTheme=%s',
        async (dark, theme, expected) => {
            const runtime = {initialize: vi.fn(), run: vi.fn().mockResolvedValue(undefined)};
            vi.stubGlobal('mermaidJsonp', {
                push: (load: (api: typeof runtime) => Promise<void>) => load(runtime),
            });
            const nodes = [document.createElement('div')];
            const {signal} = new AbortController();

            await renderMermaid(nodes, dark, 'nonce', signal, theme);

            expect(runtime.initialize).toHaveBeenCalledWith(
                expect.objectContaining({theme: expected}),
            );
            expect(runtime.run).toHaveBeenCalledWith({nodes, nonce: 'nonce', signal});
        },
    );
});
