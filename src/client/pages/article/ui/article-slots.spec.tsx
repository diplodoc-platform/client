import {renderToString} from 'react-dom/server';
import {render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {ArticleContent, ArticleTags} from '@/client/entities/article';
import {ArticlePage} from './article-page';

const content = {
    articleId: 'guide',
    headingHtml: 'A &amp; <em>B</em>',
    html: '<details><summary>More</summary><p>Body</p></details>',
    updatedAt: '2024-01-02',
};

describe('article slots', () => {
    it('attaches a host action only to an actual article heading', () => {
        const {container, rerender} = render(
            <ArticlePage
                article={{
                    ...content,
                    id: 'guide',
                    title: 'Guide',
                    headings: [],
                    metadata: {title: 'Guide'},
                }}
                navigation={{items: []}}
                headingAction={<button>Save</button>}
            />,
        );

        expect(container.querySelector('h1 button')).toHaveTextContent('Save');

        rerender(
            <ArticlePage
                article={{
                    ...content,
                    id: 'next',
                    title: 'Next',
                    headingHtml: undefined,
                    headings: [],
                    metadata: {title: 'Next'},
                }}
                navigation={{items: []}}
                headingAction={<button>Save</button>}
            />,
        );

        expect(container.querySelector('h1 button')).toBeNull();
    });

    it('links only the tags for which the host provides a search target', () => {
        const tags = ['api', 'guide'];
        const {container, rerender} = render(<ArticleTags tags={tags} />);

        expect(container.querySelector('a')).toBeNull();

        rerender(
            <ArticleTags
                tags={tags}
                getTagLink={(tag) => (tag === 'api' ? '/search?tags=api' : undefined)}
            />,
        );

        expect(container.querySelectorAll('a')).toHaveLength(1);
        expect(container.querySelector('a')).toHaveAttribute('href', '/search?tags=api');
        expect(container.querySelector('span')).toHaveTextContent('guide');
    });

    it('renders notices above breadcrumbs and the byline below the title on the server', () => {
        const html = renderToString(
            <ArticlePage
                article={{
                    ...content,
                    id: 'guide',
                    title: 'Guide',
                    headings: [],
                    metadata: {title: 'Guide'},
                }}
                navigation={{items: [], breadcrumbs: [{name: 'Topic'}]}}
                beforeArticle={<aside>Notice</aside>}
                articleByline={<span>Author</span>}
            />,
        );
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const text = doc.body.textContent;
        expect(text).toMatch(/Notice.*Topic.*A & B.*Author.*Body/su);
        expect(doc.querySelectorAll('h1')).toHaveLength(1);
        expect(doc.querySelector('h1 + span')?.textContent).toBe('Author');
        expect(doc.querySelector('time')).toBeNull();
    });

    it('keeps the active body and mobile heading control while replacing the byline', () => {
        const view = (name: string) => (
            <ArticleContent
                {...content}
                articleByline={<span>{name}</span>}
                headingAction={<button type="button">Share</button>}
            />
        );
        const {container, rerender} = render(view('Alice'));
        const details = container.querySelector('details');
        details?.setAttribute('open', '');

        rerender(view('Bob'));
        expect(container.querySelector('h1 + span')?.textContent).toBe('Bob');
        expect(container.querySelector('h1 button')?.textContent).toBe('Share');
        expect(container.querySelector('details')).toBe(details);
        expect(details).toHaveAttribute('open');
    });
});
