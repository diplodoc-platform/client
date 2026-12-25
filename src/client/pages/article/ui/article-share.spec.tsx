import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {DocumentMenuContext} from '@/client/shared/document-menu';
import {UIKitProvider} from '@/client/shared/uikit';

import {ArticlePage} from './article-page';

const originalUrl = location.href;
const originalTitle = document.title;
const title = 'Setup & use';

afterEach(() => {
    vi.unstubAllGlobals();
    history.replaceState(null, '', originalUrl);
    document.title = originalTitle;
});

function renderArticle(heading: boolean, share?: Navigator['share']) {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {share, clipboard: {writeText}});
    vi.stubGlobal('prompt', vi.fn());

    document.title = title + ' | Project';
    const menu = heading ? {container: document.createElement('div'), close: vi.fn()} : null;
    render(
        <DocumentMenuContext.Provider value={menu}>
            <ArticlePage
                article={{
                    id: 'guide',
                    title,
                    headingHtml: 'Setup &amp; <em>use</em>',
                    html: '<p>Body</p>',
                    metadata: {title: document.title},
                    headings: heading
                        ? []
                        : [
                              {id: 'intro', text: 'Intro', href: '#intro', level: 2},
                              {id: 'end', text: 'End', href: '#end', level: 2},
                          ],
                }}
                activeHeadingId="intro"
                navigation={{items: [{id: 'guide', text: 'Guide', href: '/guide'}]}}
            />
        </DocumentMenuContext.Provider>,
        {wrapper: UIKitProvider},
    );

    const button = screen.getByRole('button', {name: 'Share'});
    expect(button.closest(heading ? 'h1' : '[data-document-toolbar]')).not.toBeNull();
    history.replaceState(null, '', '/guide?revision=2#intro');
    return {button, writeText};
}

describe.each([
    {placement: 'toolbar', heading: false},
    {placement: 'heading', heading: true},
])('sharing from the $placement', ({heading}) => {
    it('shares the article title and live URL within the click', async () => {
        const share = vi.fn().mockResolvedValue(undefined);
        const {button, writeText} = renderArticle(heading, share);

        await act(async () => {
            fireEvent.click(button);
            expect(share).toHaveBeenCalledExactlyOnceWith({title, url: location.href});
        });
        expect(writeText).not.toHaveBeenCalled();
    });

    it('copies only the live URL and confirms the action when Web Share is unavailable', async () => {
        const {button, writeText} = renderArticle(heading);
        const initialIcon = button.querySelector('svg')?.innerHTML;

        await act(async () => {
            fireEvent.click(button);
            expect(writeText).toHaveBeenCalledExactlyOnceWith(location.href);
        });
        expect(screen.getByText('Link copied')).toBeInTheDocument();
        expect(button.querySelector('svg')?.innerHTML).not.toEqual(initialIcon);
    });

    it('copies the original payload when Web Share fails after navigation', async () => {
        const share = vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
        const {button, writeText} = renderArticle(heading, share);
        const url = location.href;

        await act(async () => {
            fireEvent.click(button);
            history.replaceState(null, '', '/next');
        });
        expect(writeText).toHaveBeenCalledExactlyOnceWith(url);
    });

    it('leaves the clipboard untouched when the user cancels', async () => {
        const share = vi.fn().mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
        const {button, writeText} = renderArticle(heading, share);

        await act(async () => {
            fireEvent.click(button);
        });
        expect(writeText).not.toHaveBeenCalled();
        expect(window.prompt).not.toHaveBeenCalled();
    });

    it('reports a failed copy without confirming success', async () => {
        const {button, writeText} = renderArticle(heading);
        writeText.mockRejectedValue(new Error('Clipboard unavailable'));

        await act(async () => {
            fireEvent.click(button);
        });
        expect(screen.queryByText('Link copied')).toBeNull();
        if (heading) {
            expect(screen.getByText("Couldn't copy the link")).toBeInTheDocument();
        } else {
            expect(window.prompt).toHaveBeenCalledExactlyOnceWith('Share', location.href);
        }
    });
});
