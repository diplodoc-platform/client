import {describe, expect, it} from 'vitest';

import {refreshFragmentLinks} from './browser-fragment-links';
import {qualifyFragmentLinks} from './fragment-links';

describe('static article fragments', () => {
    it('rewrites only HTML anchor hrefs and keeps all other source markup intact', () => {
        const html = `<p><a href='#one&amp;two'>Note</a><a href="other.html#one">Other</a></p>
<svg><a href="#symbol"><use href="#symbol" /></a></svg>
<code>&lt;a href="#one"&gt;</code>
<!-- <a href="#comment"> --><script>const text = '<a href="#script">';</script>`;

        expect(qualifyFragmentLinks(html, 'ru/not#es.html')).toBe(
            html.replace(
                "href='#one&amp;two'",
                'href="ru/not%23es.html#one&amp;two" data-cli-fragment',
            ),
        );
    });

    it('encodes path segments, escapes decoded attributes and does not qualify twice', () => {
        const html = `<a HREF='&#35;x&quot;&amp;y'>X</a><a href=#y data-cli-fragment>Y</a>`;
        const path = 'ru/Я 100%/notes';
        const qualified = qualifyFragmentLinks(html, path);

        expect(qualified).toBe(
            '<a href="ru/%D0%AF%20100%25/notes#x&quot;&amp;y" data-cli-fragment>X</a>' +
                '<a href="ru/%D0%AF%20100%25/notes#y" data-cli-fragment>Y</a>',
        );
        expect(qualifyFragmentLinks(qualified, path)).toBe(qualified);
    });

    it('keeps the original source order when the parser moves or reconstructs anchors', () => {
        const html =
            '<table><tr><td><a href="#first">A</a></td></tr><a href="#second">B</a></table>' +
            '<p><a href="#last">C</p>D';

        expect(qualifyFragmentLinks(html, 'page')).toBe(
            html.replaceAll(/href="(#[a-z]+)"/gu, 'href="page$1" data-cli-fragment'),
        );
    });

    it('retains the publication prefix and the request query after mounting', () => {
        const original = window.location.href;
        const base = document.createElement('base');
        base.href = '/docs/';

        try {
            window.history.replaceState(null, '', '/docs/ru/page.html?mode=full');
            document.head.append(base);

            const article = document.createElement('article');
            article.innerHTML = qualifyFragmentLinks('<a href="#note">Note</a>', 'ru/page.html');
            refreshFragmentLinks(article);

            expect(article.querySelector('a')?.getAttribute('href')).toBe(
                '/docs/ru/page.html?mode=full#note',
            );
        } finally {
            base.remove();
            window.history.replaceState(null, '', original);
        }
    });
});
