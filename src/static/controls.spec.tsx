import type {ComponentProps, PropsWithChildren} from 'react';
import type {Feedback, FeedbackSendData, PdfControl} from '@diplodoc/components';

import {act, fireEvent, within} from '@testing-library/react';
import {hydrateRoot} from 'react-dom/client';
import {afterEach, expect, it, vi} from 'vitest';

import {createBrowserRuntime} from '../client';
import {bootstrap, staticRouting} from './application';
import {renderStaticPage} from './server';
import {browserArticleCache} from './static-content';

vi.mock('@/client/shared/hooks/use-components', async () => {
    const {useIsSSR} = await import('../client/shared/hooks/use-is-ssr');
    const controls = {
        ControlSizes: {M: 'm', L: 'l', XL: 'xl'},
        ControlsLayout: ({children}: PropsWithChildren) => children,
        FullScreenControl: () => null,
        PdfControl: ({pdfLink, size, icon}: ComponentProps<typeof PdfControl>) => (
            <a href={pdfLink} data-size={size} aria-label="PDF">
                <img src={icon} alt="" />
            </a>
        ),
        FeedbackView: {Regular: 'regular', Wide: 'wide'},
        Feedback: ({
            view,
            isLiked,
            showComment,
            onSendFeedback,
        }: ComponentProps<typeof Feedback>) => (
            <>
                <button
                    aria-pressed={isLiked}
                    onClick={() =>
                        onSendFeedback({
                            type: isLiked ? 'indeterminate' : 'like',
                        } as FeedbackSendData)
                    }
                >
                    {view}
                </button>
                {showComment && (
                    <button
                        onClick={() =>
                            onSendFeedback({type: 'comment', comment: 'OK'} as FeedbackSendData)
                        }
                    >
                        Comment
                    </button>
                )}
            </>
        ),
    };
    return {
        useComponents: () => (useIsSSR() ? undefined : controls),
    };
});

afterEach(() => {
    vi.unstubAllGlobals();
});

it.each([undefined, false])(
    'hydrates the configured PDF and keeps toolbar and article ratings in sync (showAside=%s)',
    async (showAside) => {
        const post = vi.fn().mockResolvedValue({});
        vi.stubGlobal('fetch', post);
        const icon = '<svg xmlns="http://www.w3.org/2000/svg"><path id="custom"/></svg>';
        const src = 'data:image/svg+xml,' + encodeURIComponent(icon);
        const html = await renderStaticPage({
            source: {
                path: 'ru/guide.html',
                title: 'Guide',
                html: '<p>Article body</p>',
                metadata: {title: 'Guide'},
                editHref: 'edit.html',
            },
            document: {
                baseHref: '../',
                lang: 'ru',
                direction: 'ltr',
                manifest: {styles: [], preload: [], headScripts: [], bodyScripts: []},
                features: {
                    pdf: {href: 'guide.pdf', position: 'header', size: 'xl', icon},
                    feedback: {url: '/feedback', page: 'ru/guide', showComment: true, showAside},
                },
            },
        });
        document.open();
        document.write(html);
        document.close();

        const page = within(document.body);
        const article = page.getByRole('article');
        expect(article.querySelector('h1')).toHaveTextContent('Guide');
        expect(article.querySelector('p')).toHaveTextContent('Article body');
        const initial = page.getByRole('link', {name: 'PDF'});
        expect(initial).toHaveAttribute('href', 'guide.pdf');
        expect(initial).toHaveClass('g-button_size_xl');
        expect(initial.querySelector('img')).toHaveAttribute('src', src);
        expect(document.getElementById('custom')).toBeNull();

        const queryClient = browserArticleCache();
        const runtime = createBrowserRuntime({queryClient});
        const {element} = await bootstrap({
            runtime,
            providers: [staticRouting.provideDataSource({load: vi.fn()})],
        });
        const onRecoverableError = vi.fn();
        const root = await act(async () => hydrateRoot(document, element, {onRecoverableError}));
        try {
            const wide = await within(article).findByRole('button', {name: 'wide'});
            expect(page.getByRole('article')).toBe(article);
            expect(onRecoverableError).not.toHaveBeenCalled();
            const pdf = page.getByRole('link', {name: 'PDF'});
            expect(pdf).toHaveAttribute('data-size', 'xl');
            expect(pdf.querySelector('img')).toHaveAttribute('src', src);

            const tools = document.querySelector<HTMLElement>('.dc-reader-tools');
            if (!tools) throw new Error('Missing reader toolbar');
            const panel = within(tools);
            expect(panel.getByRole('link')).toHaveAttribute('href', 'edit.html');
            if (showAside === false) {
                expect(page.queryByRole('button', {name: 'regular'})).toBeNull();
                expect(panel.queryByText('Comment')).toBeNull();
                fireEvent.click(wide);
            } else {
                const regular = panel.getByRole('button', {name: 'regular'});
                fireEvent.click(regular);
                expect(wide).toHaveAttribute('aria-pressed', 'true');
                fireEvent.click(panel.getByText('Comment'));
                expect(regular).toHaveAttribute('aria-pressed', 'true');
                fireEvent.click(wide);
                expect(regular).toHaveAttribute('aria-pressed', 'false');
            }

            expect(post.mock.calls.map(([url, init]) => [url, JSON.parse(init.body).type])).toEqual(
                (showAside === false ? ['like'] : ['like', 'comment', 'indeterminate']).map(
                    (type) => ['/feedback', type],
                ),
            );
            expect(JSON.parse(post.mock.calls[0][1].body).page).toBe('ru/guide');
        } finally {
            await act(async () => root.unmount());
            runtime.dispose();
            queryClient.clear();
        }
    },
);
