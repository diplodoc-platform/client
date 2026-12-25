import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {ArticleMetadata} from './article-metadata';

describe('ArticleMetadata', () => {
    it('removes stale metadata when the next article has no links or Open Graph', () => {
        const view = render(
            <ArticleMetadata
                metadata={{
                    title: 'First article',
                    canonical: 'https://docs.test/first',
                    openGraph: {
                        type: 'article',
                        url: 'https://docs.test/first',
                        locale: 'ru_RU',
                        title: 'Share first article',
                        description: 'First description',
                        image: 'https://docs.test/cover.png?size=1200&format=jpg',
                    },
                    alternates: [
                        {href: 'https://docs.test/de/first', hrefLang: 'de'},
                        {href: 'https://docs.test/first.md', type: 'text/markdown'},
                    ],
                }}
            />,
            {container: document.head},
        );

        expect(document.title).toBe('First article');
        expect(document.head.querySelectorAll('title')).toHaveLength(1);
        expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
        expect(document.head.querySelectorAll('link[rel="alternate"]')).toHaveLength(2);
        expect(
            document.head.querySelector('meta[property="og:title"]')?.getAttribute('content'),
        ).toBe('Share first article');
        expect(
            document.head.querySelector('meta[property="og:description"]')?.getAttribute('content'),
        ).toBe('First description');
        expect(
            document.head.querySelector('meta[property="og:image"]')?.getAttribute('content'),
        ).toBe('https://docs.test/cover.png?size=1200&format=jpg');

        for (const [field, value] of Object.entries({
            type: 'article',
            url: 'https://docs.test/first',
            locale: 'ru_RU',
        })) {
            const tags = document.head.querySelectorAll(`meta[property="og:${field}"]`);
            expect(tags).toHaveLength(1);
            expect(tags[0].getAttribute('content')).toBe(value);
        }

        view.rerender(<ArticleMetadata metadata={{title: 'Next article', alternates: []}} />);

        expect(document.title).toBe('Next article');
        expect(document.head.querySelectorAll('title')).toHaveLength(1);
        expect(document.head.querySelectorAll('link[rel="canonical"]')).toHaveLength(0);
        expect(document.head.querySelectorAll('link[rel="alternate"]')).toHaveLength(0);
        expect(document.head.querySelectorAll('meta[property^="og:"]')).toHaveLength(0);
    });
});
