import {fireEvent, renderHook} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {useActiveHeading} from './use-active-heading';

const headings = [{id: 'intro'}, {id: 'body'}, {id: 'end'}];

function article(height: number) {
    const content = document.createElement('article');
    const root = document.documentElement;
    document.body.append(content);
    vi.spyOn(root, 'scrollHeight', 'get').mockReturnValue(height);
    vi.stubGlobal('innerHeight', 600);
    vi.stubGlobal('scrollY', 0);
    root.style.scrollPaddingTop = '40px';

    for (const [index, {id}] of headings.entries()) {
        const heading = document.createElement('h2');
        heading.id = id;
        heading.style.scrollMarginTop = '24px';
        heading.getBoundingClientRect = () =>
            new DOMRect(0, 100 + 220 * index - window.scrollY, 80, 20);
        content.append(heading);
    }

    return content;
}

afterEach(() => {
    document.querySelector('article')?.remove();
    document.documentElement.style.removeProperty('scroll-padding-top');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe('useActiveHeading', () => {
    it('does not announce the first section while it is below the viewport', () => {
        article(1000);
        vi.stubGlobal('innerHeight', 90);
        const {result} = renderHook(() => useActiveHeading(headings, ''));
        expect(result.current).toBeUndefined();

        vi.stubGlobal('scrollY', 40);
        fireEvent.scroll(window);
        expect(result.current).toBe('intro');

        vi.stubGlobal('scrollY', 0);
        fireEvent.scroll(window);
        expect(result.current).toBeUndefined();
    });

    it('tracks the sticky header offsets and the final section at the end of scroll', () => {
        article(1000);
        const {result} = renderHook(() => useActiveHeading(headings, ''));
        expect(result.current).toBe('intro');

        vi.stubGlobal('scrollY', 256);
        fireEvent.scroll(window);
        expect(result.current).toBe('body');

        vi.stubGlobal('scrollY', 400);
        fireEvent.scroll(window);
        expect(result.current).toBe('end');

        vi.stubGlobal('scrollY', 0);
        vi.stubGlobal('innerHeight', 1200);
        fireEvent.resize(window);
        expect(result.current).toBe('intro');
    });

    it('keeps the selected section if scrolling is clamped by the document end', () => {
        article(700);
        vi.stubGlobal('scrollY', 100);
        const {result, rerender} = renderHook(({hash}) => useActiveHeading(headings, hash), {
            initialProps: {hash: '#body'},
        });
        expect(result.current).toBe('body');

        vi.stubGlobal('scrollY', 0);
        fireEvent.scroll(window);
        expect(result.current).toBe('intro');

        vi.stubGlobal('innerHeight', 800);
        rerender({hash: '#end'});
        expect(result.current).toBe('intro');
    });

    it('keeps the first heading on short pages and follows a new route without matching heading nodes', () => {
        const content = article(600);
        const {result, rerender} = renderHook(({hash}) => useActiveHeading(headings, hash), {
            initialProps: {hash: ''},
        });
        expect(result.current).toBe('intro');

        content.remove();
        rerender({hash: '#%D1%8F'});
        expect(result.current).toBe('я');
    });
});
