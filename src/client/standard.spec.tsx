import {fireEvent, render, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import {createServerRuntime} from '@/server/create-server-runtime';
import {renderToStreamApplication} from '@/server/render';

import {createApplicationScope} from './app/lib/application/application-scope';
import {type ApplicationBootstrap, bootstrapApplication, createPageRouting} from './index';
import {ReadingSettings} from './pages/article/ui/reading-settings';
import {StandardArticleRoute, bootstrapStandardPage, createStandardRootProvider} from './standard';
import {type ArticlePageData, CoreProviders, type ReadingTheme} from './ui';

const routing = createPageRouting<string, ArticlePageData>({
    id: 'test.standard',
    resolveRequest: ({url}) => url.pathname,
});
const route = {routing, shouldHandleLink: () => false};

const manifest = {
    preload: [{rel: 'preload', as: 'font', href: 'font.woff2'}],
    styles: [{rel: 'stylesheet', href: 'reader.css'}],
    headScripts: [{src: 'early.js'}],
    bodyScripts: [{type: 'module', src: 'reader.js'}],
};

async function renderPage(bootstrap: ApplicationBootstrap) {
    const runtime = createServerRuntime({
        manifest,
        request: new Request('https://docs.test/guide/'),
    });
    const source = routing.provideDataSource({
        async load(path) {
            return {
                kind: 'page',
                data: {
                    article: {
                        id: path,
                        title: 'Guide',
                        html: '<h1>Guide</h1>',
                        headings: [],
                        metadata: {title: 'Guide'},
                    },
                    navigation: {items: []},
                },
            };
        },
    });

    const response = await renderToStreamApplication(bootstrap, {
        runtime,
        providers: [source],
        createErrorResponse(error) {
            throw error;
        },
    });

    expect(response.status).toBe(200);
    return new DOMParser().parseFromString(await response.text(), 'text/html');
}

describe('Standard documentation page', () => {
    it.each([
        {lang: 'ru', label: 'Поиск по документации', button: 'Найти'},
        {lang: 'en', label: 'Search documentation', button: 'Search'},
    ])(
        'renders the host search target with $lang controls during SSR',
        async ({lang, label, button}) => {
            const restore = vi.fn(() => 'dark' as const);
            const save = vi.fn();
            const page = await renderPage((context) =>
                bootstrapStandardPage(
                    {
                        ...route,
                        searchHref: 'search/index.html',
                        document: {lang, baseHref: '/guide/'},
                        theme: {initial: 'light', available: ['light', 'dark'], restore, save},
                    },
                    context,
                ),
            );

            expect(page.querySelector('article h1')?.textContent).toBe('Guide');
            expect(page.body.classList.contains('g-root_theme_light')).toBe(true);
            expect(restore).not.toHaveBeenCalled();
            expect(save).not.toHaveBeenCalled();

            const form = page.querySelector<HTMLFormElement>('form[role="search"]');
            expect(form?.getAttribute('action')).toBe('search/index.html');
            expect(form?.method).toBe('get');
            expect(form?.getAttribute('aria-label')).toBe(label);
            const input = form?.querySelector<HTMLInputElement>(
                'input[type="search"][name="query"]',
            );
            expect(input?.required).toBe(true);
            expect(input?.getAttribute('aria-label')).toBe(label);
            expect(form?.querySelector('button[type="submit"]')?.textContent).toBe(button);
        },
    );

    it('renders the site header and the same article in one document before hydration', async () => {
        const page = await renderPage((context) =>
            bootstrapStandardPage(
                {
                    ...route,
                    navigation: {
                        logo: {
                            light: {icon: 'light.svg', text: 'Docs'},
                            dark: {icon: 'dark.svg', text: 'Docs'},
                        },
                        footer: {menuItems: [{text: 'Help', url: 'ru/help/'}]},
                        header: {
                            leftItems: [{type: 'link', text: 'Guide', url: 'guide/'}],
                            rightItems: [{type: 'controls'}],
                        },
                    },
                    searchHref: 'search/index.html',
                    document: {lang: 'ru', baseHref: '/guide/'},
                    theme: {initial: 'dark', available: ['light', 'dark']},
                },
                context,
            ),
        );
        const header = page.querySelector('nav[aria-label="Главное меню"]');
        expect(header?.querySelector('img')?.getAttribute('src')).toBe('dark.svg');
        expect(header?.querySelector('a[href="guide/"]')?.textContent).toBe('Guide');
        expect(header?.querySelectorAll('form[role="search"]')).toHaveLength(1);
        const help = page.querySelector('footer a[href="ru/help/"]');
        expect(help?.textContent).toBe('Help');
        expect(help?.getAttribute('target')).toBe('_blank');
        expect(page.querySelectorAll('main')).toHaveLength(1);
        expect(page.querySelector('article h1')?.textContent).toBe('Guide');
        expect(page.body.classList.contains('dc-root_wide-format')).toBe(true);
    });

    it('omits the search form when the host does not supply a search target', async () => {
        const page = await renderPage((context) =>
            bootstrapStandardPage(
                {
                    ...route,
                    document: {lang: 'en', baseHref: '/guide/'},
                    theme: {initial: 'light', available: ['light', 'dark']},
                },
                context,
            ),
        );

        expect(page.querySelector('article h1')?.textContent).toBe('Guide');
        expect(page.querySelector('form[role="search"]')).toBeNull();
    });

    it('sets the host policies and base URL before emitting each runtime asset once', async () => {
        const policies = ["default-src 'self'", 'img-src https://images.test'];
        const page = await renderPage((context) =>
            bootstrapStandardPage(
                {
                    ...route,
                    document: {
                        lang: 'en',
                        baseHref: '/docs/',
                        contentSecurityPolicies: policies,
                        resources: <link rel="stylesheet" href="project.css" />,
                    },
                    theme: {initial: 'light', available: ['light', 'dark']},
                },
                context,
            ),
        );

        const head = page.head.querySelectorAll(
            'meta[http-equiv="Content-Security-Policy"], base, link, script[src]',
        );
        expect(
            Array.from(
                head,
                (node) =>
                    node.getAttribute('content') ??
                    node.getAttribute('href') ??
                    node.getAttribute('src'),
            ),
        ).toEqual([...policies, '/docs/', 'font.woff2', 'reader.css', 'early.js', 'project.css']);
        expect(
            Array.from(page.body.querySelectorAll('script[src]'), (node) =>
                node.getAttribute('src'),
            ),
        ).toEqual(['reader.js']);

        const state = page.querySelector('script#diplodoc-app-state')?.textContent;
        expect(JSON.parse(state ?? '{}')['application.manifest']).toEqual(manifest);
    });

    it('allows a custom shell to reuse the article without nesting the standard layout', async () => {
        const page = await renderPage((context) =>
            bootstrapApplication(
                () => (
                    <section id="custom">
                        <StandardArticleRoute {...route} />
                    </section>
                ),
                {},
                context,
            ),
        );

        expect(page.querySelector('#custom article h1')?.textContent).toBe('Guide');
        expect(page.querySelector('.diplodoc-app__content')).toBeNull();
    });
});

describe('Standard reading theme', () => {
    function mountTheme(restored: ReadingTheme) {
        const save = vi.fn();
        const Provider = createStandardRootProvider({
            initial: 'light',
            available: ['light', 'dark'],
            restore: () => restored,
            save,
        });

        const {container} = render(
            <Provider CoreProvider={CoreProviders} scope={createApplicationScope()}>
                <ReadingSettings
                    value={{textSize: 'm', wide: false, showMiniToc: true}}
                    hasHeadings={false}
                    showLayoutSettings={false}
                    onChange={vi.fn()}
                />
            </Provider>,
        );

        return {settings: within(container), save};
    }

    it('restores only supported themes and saves the user choice for the active host alone', () => {
        const first = mountTheme('dark');
        const second = mountTheme('system');

        expect(first.settings.getByLabelText('Dark')).toBeChecked();
        expect(second.settings.getByLabelText('Light')).toBeChecked();
        expect(second.settings.queryByLabelText('System')).toBeNull();
        expect(first.save).not.toHaveBeenCalled();
        expect(second.save).not.toHaveBeenCalled();

        fireEvent.click(second.settings.getByLabelText('Dark'));
        fireEvent.click(first.settings.getByLabelText('Light'));

        expect(first.settings.getByLabelText('Light')).toBeChecked();
        expect(second.settings.getByLabelText('Dark')).toBeChecked();
        expect(first.save.mock.calls).toEqual([['light']]);
        expect(second.save.mock.calls).toEqual([['dark']]);
    });
});
