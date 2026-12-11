import {renderToString} from 'react-dom/server';

import {describe, expect, it} from 'vitest';

import {ArticleMetadata} from '@/client/entities/article';

import type {ArticlePageData} from '../model/types';
import {ArticlePage} from './article-page';

const page: ArticlePageData = {
    article: {
        id: 'article-one',
        title: 'First article',
        html: '<h1 id="first">First article</h1><p>Prepared content</p>',
        headings: [{id: 'first', text: 'First article', href: '#first', level: 1}],
        metadata: {
            title: 'First & metadata',
            canonical: 'https://docs.test/first',
            alternates: [
                {
                    href: 'https://docs.test/first.md',
                    type: 'text/markdown',
                    title: 'Markdown version',
                },
            ],
        },
    },
    navigation: {
        items: [{id: 'first', text: 'First article', href: '/first'}],
        activeItemId: 'first',
    },
};

describe('ArticlePage', () => {
    it('server-renders prepared HTML, page navigation and explicit head metadata before runtime activation', () => {
        const html = renderToString(
            <html>
                <head>
                    <ArticleMetadata metadata={page.article.metadata} />
                </head>
                <body>
                    <ArticlePage {...page} />
                </body>
            </html>,
        );
        const document = new DOMParser().parseFromString(html, 'text/html');

        expect(document.title).toBe('First & metadata');
        expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
        expect(document.head.querySelector('link[rel="alternate"]')?.getAttribute('type')).toBe(
            'text/markdown',
        );
        expect(document.head.querySelector('link[rel="alternate"]')?.getAttribute('title')).toBe(
            'Markdown version',
        );
        expect(document.querySelector('main a[href$=".md"]')).toBeNull();
        expect(document.querySelectorAll('main')).toHaveLength(1);
        expect(document.querySelector('article h1')?.textContent).toBe('First article');
        expect(
            document.querySelector('[data-article-content]')?.hasAttribute('data-article-ready'),
        ).toBe(false);
        expect(
            document
                .querySelector('nav[aria-label="Documentation"] a')
                ?.getAttribute('aria-current'),
        ).toBe('page');
        expect(
            document.querySelector('nav[aria-label="Article navigation"] a')?.getAttribute('href'),
        ).toBe('#first');
        expect(document.querySelector('nav[aria-label="Breadcrumbs"]')).toBeNull();
    });

    it('server-renders ancestor links and marks the current article in the breadcrumbs', () => {
        const html = renderToString(
            <ArticlePage
                {...page}
                navigation={{
                    ...page.navigation,
                    breadcrumbs: [
                        {name: 'Parent', url: '/docs/parent?version=stable'},
                        {name: 'First article'},
                    ],
                }}
            />,
        );
        const document = new DOMParser().parseFromString(html, 'text/html');
        const navigation = document.querySelector('main nav[aria-label="Breadcrumbs"]');

        expect(navigation?.querySelector('a')?.textContent).toBe('Parent');
        expect(navigation?.querySelector('a')?.getAttribute('href')).toBe(
            '/docs/parent?version=stable',
        );
        expect(navigation?.querySelector('[aria-current="page"]')?.textContent).toBe(
            'First article',
        );
        expect(navigation?.querySelector('a[aria-current="page"]')).toBeNull();
    });

    const adjacentItems = [
        {id: 'first', text: 'First article', href: '/first?revision=local'},
        {
            id: 'group',
            text: 'Group without an article',
            items: [
                {id: 'inline', text: 'Local heading', href: '#introduction'},
                {id: 'second', text: 'Second article', href: '/nested/second?revision=local'},
                {
                    id: 'section',
                    text: 'Second article heading',
                    href: '/nested/second?revision=local#details',
                },
                {
                    id: 'external',
                    text: 'External article',
                    href: '//example.test/reference',
                    external: true,
                },
            ],
        },
    ];

    it.each([
        ['first', null, '/nested/second?revision=local'],
        ['second', '/first?revision=local', '//example.test/reference'],
        ['external', '/nested/second?revision=local#details', null],
    ])(
        'renders only the real neighbours of %s in TOC order on the server',
        (activeItemId, prev, next) => {
            const html = renderToString(
                <ArticlePage {...page} navigation={{items: adjacentItems, activeItemId}} />,
            );
            const document = new DOMParser().parseFromString(html, 'text/html');
            const navigation = document.querySelector('nav[aria-label="Adjacent articles"]');

            expect(
                navigation
                    ?.querySelector('a[data-adjacent-article="prev"]')
                    ?.getAttribute('href') ?? null,
            ).toBe(prev);
            expect(
                navigation
                    ?.querySelector('a[data-adjacent-article="next"]')
                    ?.getAttribute('href') ?? null,
            ).toBe(next);
            const external = navigation?.querySelector('a[target="_blank"]');
            expect(external?.getAttribute('rel')).toBe(
                activeItemId === 'second' ? 'noopener noreferrer' : undefined,
            );
        },
    );

    it.each(['missing', 'group', 'section', undefined])(
        'omits adjacent navigation for %s without an active article',
        (activeItemId) => {
            const html = renderToString(
                <ArticlePage {...page} navigation={{items: adjacentItems, activeItemId}} />,
            );

            expect(html).not.toContain('Adjacent articles');
        },
    );
});
