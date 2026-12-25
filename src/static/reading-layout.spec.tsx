import {act, fireEvent, waitFor, within} from '@testing-library/react';
import {hydrateRoot} from 'react-dom/client';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {createBrowserRuntime} from '../client';
import {bootstrap, staticRouting} from './application';
import {renderStaticPage} from './server';
import {browserArticleCache} from './static-content';

vi.mock('@/client/shared/hooks/use-components', () => ({
    useComponents: (enabled = true) =>
        enabled
            ? {
                  ControlsLayout: ({children}: {children: React.ReactNode}) => children,
                  ControlSizes: {M: 'm', L: 'l'},
                  FullScreenControl: ({
                      value,
                      onChange,
                  }: {
                      value: boolean;
                      onChange: (value: boolean) => void;
                  }) => <button onClick={() => onChange(!value)}>Reading mode</button>,
                  TextSizes: {S: 's', M: 'm', L: 'l'},
                  Theme: {Light: 'light', Dark: 'dark'},
                  SettingsControl: ({
                      wideFormat,
                      onChangeWideFormat,
                  }: {
                      wideFormat: boolean;
                      onChangeWideFormat: (value: boolean) => void;
                  }) => (
                      <button onClick={() => onChangeWideFormat(!wideFormat)}>Toggle width</button>
                  ),
              }
            : undefined,
}));

async function openPage(header = false, embedded = false) {
    const html = await renderStaticPage({
        document: {
            baseHref: './',
            lang: 'en',
            direction: 'ltr',
            manifest: {styles: [], preload: [], headScripts: [], bodyScripts: []},
            navigation: header ? {header: {rightItems: [{type: 'controls'}]}} : undefined,
        },
        data: {
            article: {
                id: 'guide/article.html',
                title: 'Guide',
                html: '<h2 id="one">One</h2>',
                headings: [{id: 'one', href: '#one', text: 'One', level: 2}],
                metadata: {title: 'Guide'},
            },
            navigation: {items: []},
        },
    });
    document.open();
    document.write(html);
    document.close();

    expect(document.documentElement).not.toHaveAttribute('data-static-embed');
    if (embedded) document.documentElement.dataset.staticEmbed = 'true';

    const article = document.querySelector('article');
    expect(article).toHaveClass('text-size_m');
    const queryClient = browserArticleCache();
    const runtime = createBrowserRuntime({queryClient});
    const {element} = await bootstrap({
        runtime,
        embedded,
        providers: [staticRouting.provideDataSource({load: vi.fn()})],
    });
    const hydrationErrors = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(document, element, {onRecoverableError}));
    await waitFor(() => expect(document.querySelector('[data-reading-mode]')).toBeInTheDocument());
    expect(document.querySelector('article')).toBe(article);
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(hydrationErrors).not.toHaveBeenCalled();
    hydrationErrors.mockRestore();

    return async () => {
        await act(async () => root.unmount());
        runtime.dispose();
        queryClient.clear();
    };
}

afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.restoreAllMocks();
});

describe('Static reading preferences', () => {
    it('hydrates a prepainted embedded article without replacing the document or controls', async () => {
        const close = await openPage(true, true);

        try {
            expect(document.documentElement).toHaveAttribute('data-static-embed', 'true');
            expect(document.querySelector('[data-site-navigation]')).toBeInTheDocument();
        } finally {
            await close();
        }
    });

    it('round-trips v5 strings between standalone article and header controls', async () => {
        sessionStorage.setItem('textSize', 's');
        sessionStorage.setItem('wideFormat', 'false');
        sessionStorage.setItem('showMiniToc', 'false');
        sessionStorage.setItem('fullScreen', 'true');
        const write = vi.spyOn(Storage.prototype, 'setItem');

        const close = await openPage();
        try {
            expect(document.querySelector('article')).toHaveClass('text-size_s');
            expect(document.querySelector('.dc-doc-page__aside')).toBeNull();
            expect(document.querySelector('[data-reading-mode]')).toHaveAttribute(
                'data-reading-mode',
                'true',
            );
            expect(write).not.toHaveBeenCalled();
            const page = within(document.body);
            fireEvent.click(page.getByLabelText('Large'));
            fireEvent.click(page.getByLabelText('Wide article'));
            fireEvent.click(page.getByLabelText('Article outline'));
            fireEvent.click(page.getByText('Reading mode'));
            expect(write.mock.calls).toEqual([
                ['textSize', 'l'],
                ['wideFormat', 'true'],
                ['showMiniToc', 'true'],
                ['fullScreen', 'false'],
            ]);
        } finally {
            await close();
        }

        const closeNext = await openPage(true);
        try {
            expect(document.querySelector('article')).toHaveClass('text-size_l');
            expect(document.querySelector('.dc-doc-page__aside')).toBeInTheDocument();
            expect(document.body).toHaveClass('dc-root_wide-format');
            expect(document.querySelector('[data-reading-mode]')).toHaveAttribute(
                'data-reading-mode',
                'false',
            );
            fireEvent.click(within(document.body).getAllByText('Toggle width')[0]);
            expect(document.body).not.toHaveClass('dc-root_wide-format');
            expect(sessionStorage.getItem('wideFormat')).toBe('false');
            expect(localStorage.length).toBe(0);
        } finally {
            await closeNext();
        }
    });
});
