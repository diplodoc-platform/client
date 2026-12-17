import type {StructuredPage} from '../client/ui';

import {describe, expect, it} from 'vitest';

import {createStaticManifests, resolveStaticManifest} from './manifest';

const bundle = {
    entry: 'client.js',
    css: [],
    async: [],
    styles: {
        article: ['article.css'],
        leading: ['leading.css'],
        constructor: ['constructor.css'],
    },
};

describe('static manifest', () => {
    it('runs the external theme reader in the head with the document nonce', () => {
        const pages = createStaticManifests({...bundle, theme: 'theme.js'}, '/assets');
        const page = resolveStaticManifest(pages, undefined, {}, 'nonce');
        expect(page.headScripts).toEqual([{src: '/assets/theme.js', nonce: 'nonce'}]);
        expect(pages.article.headScripts).toEqual([{src: '/assets/theme.js'}]);
    });

    it('uses the deferred selector only for portable assets and retains hosted module entries', () => {
        const portable = {...bundle, loader: 'loader.js'};
        for (const base of ['', '_bundle/', '../static/', 'file:///site/assets/']) {
            for (const manifest of Object.values(createStaticManifests(portable, base))) {
                expect(manifest.bodyScripts).toEqual([{defer: true, src: base + 'loader.js'}]);
                expect(manifest.preload).toEqual([]);
            }
        }
        for (const base of ['/static/', '//cdn.test/', 'https://cdn.test/']) {
            expect(createStaticManifests(portable, base)).toEqual(
                createStaticManifests(bundle, base),
            );
        }
    });

    it('selects the matching styles for articles, leading pages and Constructor', () => {
        const manifests = createStaticManifests(bundle, '_bundle');
        const leading: StructuredPage = {kind: 'leading', data: {title: 'Start', links: []}};
        const constructor: StructuredPage = {kind: 'constructor', data: {blocks: []}};

        expect(resolveStaticManifest(manifests)).toEqual(manifests.article);
        expect(resolveStaticManifest(manifests, leading)).toEqual(manifests.leading);
        expect(resolveStaticManifest(manifests, constructor)).toEqual(manifests.constructor);
        expect(manifests.constructor.styles).toEqual([
            {rel: 'stylesheet', href: '_bundle/constructor.css'},
        ]);
    });

    it('passes the document nonce to publication scripts without authorizing custom scripts', () => {
        const manifests = createStaticManifests(bundle, '/assets/');
        const {headScripts, bodyScripts} = resolveStaticManifest(
            manifests,
            undefined,
            {
                searchScript: 'search.js',
                pageConstructorScript: 'blocks.js',
                scripts: [{position: 'afterClient', src: 'custom.js'}],
            },
            'trusted',
        );
        expect([...headScripts, ...bodyScripts].map(({nonce}) => nonce)).toEqual([
            'trusted',
            'trusted',
            'trusted',
            undefined,
        ]);
    });

    it('loads Constructor styles once for embedded blocks before project styles', () => {
        const manifests = createStaticManifests(
            {
                ...bundle,
                styles: {...bundle.styles, constructor: ['article.css', 'constructor.css']},
            },
            '/assets',
        );
        const resources = {pageConstructorScript: 'extension.js', styles: ['custom.css']};
        const page: StructuredPage = {kind: 'constructor', data: {blocks: []}};

        for (const source of [undefined, page]) {
            const manifest = resolveStaticManifest(manifests, source, resources);

            expect(manifest.styles.map(({href}) => href)).toEqual([
                '/assets/article.css',
                '/assets/constructor.css',
                'custom.css',
            ]);
        }

        expect(resolveStaticManifest(manifests).styles.map(({href}) => href)).toEqual([
            '/assets/article.css',
        ]);
    });

    it('keeps script and stylesheet precedence without leaking resources to the next page', () => {
        const manifests = createStaticManifests(bundle, '/assets/');
        manifests.article.headScripts.push({src: 'client-head.js'});
        const original = structuredClone(manifests);
        const first = resolveStaticManifest(manifests, undefined, {
            styles: ['theme.css', 'custom.css'],
            searchScript: 'index.js',
            pageConstructorScript: 'extension.js',
            scripts: [
                {position: 'afterClient', src: 'last.js'},
                {position: 'head', src: 'extra.js', attrs: {type: 'module'}},
                {position: 'beforeClient', text: 'const x = "</ScRiPt>";', nonce: 'random'},
                {position: 'beforeClient', src: 'state.js'},
            ],
        });

        expect(first.styles.map((style) => style.href)).toEqual([
            '/assets/article.css',
            '/assets/constructor.css',
            'theme.css',
            'custom.css',
        ]);
        expect(first.headScripts).toEqual([
            {src: 'index.js'},
            {src: 'client-head.js'},
            {src: 'extra.js', type: 'module'},
        ]);
        expect(first.bodyScripts).toEqual([
            {dangerouslySetInnerHTML: {__html: 'const x = "<\\/script>";'}, nonce: 'random'},
            {src: 'state.js'},
            {type: 'module', src: '/assets/client.js'},
            {src: 'extension.js', defer: true},
            {src: 'last.js'},
        ]);
        expect(resolveStaticManifest(manifests)).toEqual(original.article);
        expect(manifests).toEqual(original);
    });
});
