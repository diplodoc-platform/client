import {describe, expect, it} from 'vitest';

import {prepareArticleDocument} from './article';
import {renderStaticPage} from './server';
import type {StaticArticleSource, StaticPublication} from './types';

const source: StaticArticleSource = {
    path: 'en/guide.html',
    html: '<p>Guide</p>',
    metadata: {title: 'Guide'},
};
const document = {
    lang: 'en',
    direction: 'ltr',
    baseHref: '../',
    manifest: {styles: [], preload: [], headScripts: [], bodyScripts: []},
} satisfies StaticPublication['document'];

describe('static article head', () => {
    it('does not require any additional tags', () => {
        const {data, extraMeta} = prepareArticleDocument(source, undefined);
        expect(data.article.metadata).toEqual({title: 'Guide'});
        expect(extraMeta).toBeUndefined();
    });

    it('preserves repeated document tags when the article provides no tags', () => {
        const tags = [
            {property: 'article:tag', content: 'First'},
            {property: 'article:tag', content: 'Second'},
        ];

        expect(prepareArticleDocument(source, tags).extraMeta).toEqual(tags);
    });

    it('keeps the existing precedence for repeated names, Open Graph properties and noindex', () => {
        const metadata = {...source.metadata, noIndex: true};
        const {data, extraMeta} = prepareArticleDocument({...source, metadata}, [
            {name: 'DESCRIPTION', content: 'first'},
            {name: 'description', content: 'last'},
            {name: 'Keywords', content: 'guide'},
            {name: 'Robots', content: 'index'},
            {property: 'og:description', content: 'first'},
            {property: 'OG:Description', content: '<b>last</b> &amp; final'},
            {property: 'og:image', content: '/images/cover.png'},
            {property: 'og:title', content: 'cleared'},
            {property: 'og:title', content: ' '},
            {name: 'VIEWPORT', content: 'ignored'},
        ]);

        expect(extraMeta).toEqual([]);
        expect(data.article.metadata).toEqual({
            title: 'Guide',
            description: 'first',
            keywords: 'guide',
            robots: 'noindex',
            openGraph: {description: 'last & final', image: '/images/cover.png'},
        });
    });

    it('renders article fields once and keeps only additional public fields in the document', async () => {
        const metadata = {
            ...source.metadata,
            tags: ['Guide'],
            meta: [
                {name: 'robots', content: 'noindex'},
                {name: 'internal', content: 'legacy-secret'},
            ],
        };
        const custom = [
            {property: 'article:tag', content: 'Extra'},
            {property: 'og:locale', content: 'en'},
            {name: 'custom', content: 'one'},
            {name: 'custom', content: 'two'},
            {httpEquiv: 'last-modified', content: '2026-10-01'},
        ];
        const extraMeta = [
            {name: 'robots', content: 'index'},
            {name: 'viewport', content: 'ignored'},
            {property: 'article:tag', content: 'Guide'},
            {property: 'og:title', content: '<em>Guide</em>'},
            ...custom,
        ];
        const contentSecurityPolicies = ["img-src 'self'"];
        const html = await renderStaticPage({
            source: {...source, metadata},
            document: {...document, extraMeta, contentSecurityPolicies},
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const contents = (selector: string) =>
            Array.from(doc.head.querySelectorAll(selector), (tag) => tag.getAttribute('content'));

        expect(contents('meta[name="robots"]')).toEqual(['noindex']);
        expect(contents('meta[property="og:title"]')).toEqual(['Guide']);
        expect(contents('meta[name="viewport"]')).toHaveLength(1);
        expect(contents('meta[property="article:tag"]').sort()).toEqual(['Extra', 'Guide']);
        expect(contents('meta[name="custom"]')).toEqual(['one', 'two']);
        expect(contents('meta[http-equiv="Content-Security-Policy"]')).toEqual(
            contentSecurityPolicies,
        );
        expect(html).not.toContain('legacy-secret');

        const state = JSON.parse(doc.getElementById('diplodoc-app-state')?.textContent ?? '{}');
        expect(state['cli.document'].extraMeta).toEqual(custom);
    });

    it('preserves search-specific metadata without an article', async () => {
        const html = await renderStaticPage({
            document: {
                ...document,
                searchPage: true,
                search: {link: 'search/index.html', worker: 'worker.js', api: 'search/api.js'},
                extraMeta: [{name: 'robots', content: 'noindex'}],
            },
        });
        const doc = new DOMParser().parseFromString(html, 'text/html');
        expect(doc.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
            'noindex',
        );
    });
});
