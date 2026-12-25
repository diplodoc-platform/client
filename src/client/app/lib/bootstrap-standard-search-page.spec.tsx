import {describe, expect, it} from 'vitest';

import {createServerRuntime} from '@/server/create-server-runtime';
import {renderToStreamApplication} from '@/server/render';

import {bootstrapStandardSearchPage} from './bootstrap-standard-search-page';

describe('Standard search document', () => {
    it.each([
        {lang: 'ru', title: 'Поиск', dir: 'ltr'},
        {lang: 'en', title: 'Search', dir: 'ltr'},
        {lang: 'he', title: 'חיפוש', dir: 'rtl'},
        {lang: 'ar-EG', title: 'بحث', dir: 'rtl'},
        {lang: 'fr', title: 'Rechercher', dir: 'ltr'},
        {lang: 'fa', title: 'Search', dir: 'rtl'},
    ])(
        'renders the $lang search page without an article data source',
        async ({lang, title, dir}) => {
            const link = '_search/' + lang + '/index.html';
            const scripts = [{src: '_search/' + lang + '/resources.js'}];
            const runtime = createServerRuntime({
                request: new Request('https://docs.test/guide/' + link),
                manifest: {preload: [], styles: [], headScripts: scripts, bodyScripts: []},
            });

            const response = await renderToStreamApplication(
                (context) =>
                    bootstrapStandardSearchPage(
                        {
                            document: {
                                lang,
                                baseHref: '../../',
                                extraMeta: [{name: 'robots', content: 'noindex'}],
                                htmlAttributes: {'data-site': 'static'},
                            },
                            theme: {initial: 'dark', available: ['light', 'dark']},
                            search: {link, worker: '_search/worker.js', api: '_search/api.js'},
                        },
                        context,
                    ),
                {
                    runtime,
                    createErrorResponse(error) {
                        throw error;
                    },
                },
            );

            expect(response.status).toBe(200);
            const html = new DOMParser().parseFromString(await response.text(), 'text/html');
            expect(html.documentElement.lang).toBe(lang);
            expect(html.documentElement.dir).toBe(dir);
            expect(html.documentElement.dataset.site).toBe('static');
            expect(html.querySelectorAll('title')).toHaveLength(1);
            expect(html.title).toBe(title);
            expect(html.querySelector('main h1')?.textContent).toBe(title);
            expect(html.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
                'noindex',
            );
            expect(html.querySelector('head script[src]')?.getAttribute('src')).toBe(
                scripts[0].src,
            );
            expect(html.querySelector('form[method="get"]')?.getAttribute('action')).toBe(link);
            expect(html.querySelector('input[name="query"]')).not.toBeNull();
            if (lang === 'he' || lang === 'ar-EG' || lang === 'fr') {
                expect(html.querySelector('input[name="query"]')?.getAttribute('aria-label')).toBe(
                    title,
                );
                expect(html.querySelector('button[type="submit"]')?.textContent).toBe(title);
            }
            expect(html.querySelector('article')).toBeNull();
        },
    );
});
