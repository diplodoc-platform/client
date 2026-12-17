import {describe, expect, it} from 'vitest';

import {currentFragmentHref, refreshFragmentLinks} from './browser-fragment-links';

describe('links generated from bare article fragments', () => {
    const current = new URL('https://docs.test/ru/page.html?mode=full');

    it('retains the request query when qualifying a same-page fragment', () => {
        const target = new URL('page.html#footnote', current);
        expect(currentFragmentHref(target, current)).toBe('/ru/page.html?mode=full#footnote');
    });

    it.each(['', '?mode=full'])(
        'keeps the directory URL and its query %s for index anchors',
        (search) => {
            const directory = new URL('https://docs.test/en/' + search);
            expect(currentFragmentHref(new URL('index.html#intro', directory), directory)).toBe(
                '/en/' + search + '#intro',
            );
            expect(
                currentFragmentHref(new URL('../ru/index.html#intro', directory), directory),
            ).toBeUndefined();
        },
    );

    it('never turns a double slash in a local path into a protocol-relative link', () => {
        const path = new URL('https://docs.test//nested/?query');
        expect(currentFragmentHref(new URL('index.html#item', path), path)).toBeUndefined();
    });

    it('updates only marked fragment links in the mounted article', () => {
        const container = document.createElement('article');
        container.innerHTML = `
            <a data-cli-fragment href="/ru/page.html#footnote"></a>
            <a href="/ru/page.html#plain"></a>
            <a data-cli-fragment href="/ru/other.html#other"></a>`;
        const url = window.location.href;

        try {
            window.history.replaceState(null, '', '/ru/page.html?mode=full');
            refreshFragmentLinks(container);
            refreshFragmentLinks(container);
            expect(
                Array.from(container.querySelectorAll('a'), (link) => link.getAttribute('href')),
            ).toEqual([
                '/ru/page.html?mode=full#footnote',
                '/ru/page.html#plain',
                '/ru/other.html#other',
            ]);
        } finally {
            window.history.replaceState(null, '', url);
        }
    });

    it.each(['other.html#id', 'https://other.test/ru/page.html#id', 'page.html', '#id'])(
        'leaves %s untouched',
        (href) => {
            expect(currentFragmentHref(new URL(href, current), current)).toBeUndefined();
        },
    );
});
