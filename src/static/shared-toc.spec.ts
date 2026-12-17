import {describe, expect, it, vi} from 'vitest';

import {createStaticRenderer} from './server';
import type {StaticArticleSource} from './types';

const bundle = {
    entry: 'client.js',
    async: [],
    css: [],
    styles: {article: [], constructor: [], leading: []},
};
const documentOptions = {lang: 'en', direction: 'ltr', baseHref: '../'} as const;
const pages = Array.from({length: 160}, (_, index) => ({
    id: 'id-' + index,
    name: 'Page ' + index,
    href: 'guide/' + index + '.html',
}));
const toc = [
    {id: 'intro', name: 'Intro', href: 'intro.html'},
    {id: 'group', name: '<b>Notes &amp; examples</b>', items: pages},
    {id: 'hidden', name: 'Private', href: 'private.html', hidden: true},
    {id: 'end', name: 'End', href: 'end.html'},
];
const source: StaticArticleSource = {
    path: 'guide/0.html',
    html: '<p>Content</p>',
    metadata: {title: 'Guide'},
    toc,
};

function parse(html: string) {
    return new DOMParser().parseFromString(html, 'text/html');
}

describe('shared static table of contents', () => {
    it('keeps native links and adjacent pages without transferring the entire tree', async () => {
        const files = new Map<string, string>();
        const writeAsset = vi.fn(async (path: string, content: string) => {
            files.set(path, content);
        });
        const renderer = createStaticRenderer(bundle, '_bundle/', {writeAsset});
        const [first, last] = await Promise.all(
            ['guide/0.html', 'guide/159.html'].map((path) =>
                renderer.render({
                    document: documentOptions,
                    source: {...source, path},
                    nonce: path,
                    staticContent: true,
                }),
            ),
        );
        expect(writeAsset).toHaveBeenCalledTimes(2);
        const firstPage = parse(first);
        const lastPage = parse(last);
        const href = firstPage.querySelector('a[href^="_bundle/toc-"]')?.getAttribute('href');
        expect(href).toMatch(/^_bundle\/toc-[a-f0-9]+\.html$/);
        expect(lastPage.querySelector('a[href^="_bundle/toc-"]')?.getAttribute('href')).toBe(href);
        const file = href ?? '';
        const script = file.replace(/\.html$/, '.js');
        expect(firstPage.querySelector('#diplodoc-toc')?.getAttribute('src')).toBe(script);
        expect(firstPage.querySelector('#diplodoc-toc')?.getAttribute('nonce')).toBe(
            'guide/0.html',
        );
        expect(lastPage.querySelector('#diplodoc-toc')?.getAttribute('nonce')).toBe(
            'guide/159.html',
        );
        expect(files.get(script)).toContain('Page 75');
        expect(first).not.toContain('Page 75');
        expect(firstPage.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe(
            'guide/0.html',
        );
        expect(firstPage.querySelector('[rel="prev"]')?.getAttribute('href')).toBe('intro.html');
        expect(lastPage.querySelector('[rel="next"]')?.getAttribute('href')).toBe('end.html');
        const directory = parse(files.get(file) ?? '');
        expect(directory.querySelector('base')?.getAttribute('href')).toBe('../');
        expect(directory.querySelectorAll('nav a')).toHaveLength(162);
        expect(directory.querySelector('nav')?.textContent).toContain('Notes & examples');
        expect(directory.querySelector('a[href="guide/75.html"]')?.textContent).toBe('Page 75');
        expect(directory.querySelector('a[href="private.html"],script')).toBeNull();
        expect(pages[0].id).toBe('id-0');
    });

    it('keeps small and standalone publications inline and skips hidden and PDF navigation', async () => {
        const writeAsset = vi.fn(async () => {});
        const renderer = createStaticRenderer(bundle, '_bundle/', {writeAsset});
        const input = {source, document: documentOptions};
        expect(
            await renderer.render({...input, source: {...source, toc: pages.slice(0, 5)}}),
        ).toContain('Page 4');
        expect(await createStaticRenderer(bundle, '_bundle/').render(input)).toContain('Page 75');
        expect(await renderer.render({...input, singlePage: true})).toContain('Page 75');
        expect(
            await renderer.render({...input, source: {...source, showToc: false}}),
        ).not.toContain('Page 75');
        expect(
            await renderer.render({...input, document: {...documentOptions, pdfPage: true}}),
        ).not.toContain('Page 75');
        expect(writeAsset).not.toHaveBeenCalled();
    });

    it('retries failed writes and keeps the file identity stable across worker-specific ids', async () => {
        const writeAsset = vi
            .fn(async (_path: string, _content: string) => {})
            .mockRejectedValueOnce(new Error('disk full'));
        const renderer = createStaticRenderer(bundle, '_bundle/', {writeAsset});
        const input = {source, document: documentOptions};
        await expect(renderer.render(input)).rejects.toThrow('disk full');
        const html = await renderer.render(input);
        const next = await renderer.render({
            ...input,
            source: {...source, toc: toc.map((item) => ({...item, id: 'worker-' + item.id}))},
        });
        const src = (page: string) =>
            parse(page).querySelector('#diplodoc-toc')?.getAttribute('src');
        expect(src(html)).toBeTruthy();
        expect(src(html)).toBe(src(next));
    });
});
