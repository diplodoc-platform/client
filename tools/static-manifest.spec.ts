import {describe, expect, it} from 'vitest';

import {createStaticManifests} from '../src/static/manifest';

import {createStaticManifest} from './static-manifest';

describe('browser assets for static pages', () => {
    const chunks = {
        'style.css': {file: 'base.css'},
        browser: {
            isEntry: true,
            file: 'browser.js',
            imports: ['layout'],
            css: ['layout.css', 'browser.css'],
            dynamicImports: ['leading', 'constructorPage', 'mermaid', 'gallery'],
        },
        layout: {file: 'layout.js', imports: ['browser'], css: ['layout.css']},
        gallery: {file: 'gallery.js', imports: ['layout'], css: ['gallery.css']},
        mermaid: {name: 'render-mermaid', file: 'mermaid.js', css: ['diagram.css']},
        leading: {name: 'leading-content', file: 'leading.js', css: ['leading.css']},
        constructorPage: {
            name: 'constructor-content',
            file: 'constructor.js',
            imports: ['blocks'],
            css: ['constructor.css'],
        },
        blocks: {file: 'blocks.js', css: ['blocks.css']},
    };
    const common = ['base.css', 'layout.css', 'browser.css', 'gallery.css'];

    it('keeps CSS in cascade order across cycles and leaves diagrams to the lazy renderer', () => {
        const manifest = createStaticManifest(chunks);
        expect(manifest.styles.article).toEqual(common);
        expect(manifest.entry).toBe('browser.js');
        expect(manifest.css).toEqual(['layout.css', 'browser.css']);
        expect(manifest.async).toContain('diagram.css');
        expect(manifest.async).not.toContain('layout.css');
        expect(manifest.async).not.toContain('browser.js');
    });

    it('appends only the selected renderer after the lazy article styles', () => {
        expect(createStaticManifest(chunks).styles.leading).toEqual([...common, 'leading.css']);
        expect(createStaticManifest(chunks).styles.constructor).toEqual([
            ...common,
            'blocks.css',
            'constructor.css',
        ]);
    });

    it('publishes the module and only the styles of each page under the given base', () => {
        const pages = createStaticManifests(createStaticManifest(chunks), '_bundle/site');
        expect(pages.article).toEqual({
            styles: common.map((file) => ({rel: 'stylesheet', href: '_bundle/site/' + file})),
            preload: [],
            headScripts: [],
            bodyScripts: [{type: 'module', src: '_bundle/site/browser.js'}],
        });
        expect(pages.leading.styles.at(-1)?.href).toBe('_bundle/site/leading.css');
        expect(pages.constructor.styles.at(-1)?.href).toBe('_bundle/site/constructor.css');
    });

    it('requires both a JS entry and a stylesheet', () => {
        expect(() => createStaticManifest({style: {isEntry: true, file: 'style.css'}})).toThrow(
            'no entry',
        );
        expect(() => createStaticManifest({app: {isEntry: true, file: 'app.js'}})).toThrow(
            'no stylesheet',
        );
    });

    it.each(['/app', '../app', 'dist/../app', 'dist\\app', 'app?x', 'app#x'])(
        'rejects invalid bundle paths for scripts and styles (%s)',
        (path) => {
            const entry = {isEntry: true, file: 'app.js', css: ['app.css']};
            expect(() => createStaticManifest({app: {...entry, file: path + '.js'}})).toThrow(
                'Invalid browser asset path',
            );
            expect(() => createStaticManifest({app: {...entry, css: [path + '.css']}})).toThrow(
                'Invalid browser asset path',
            );
        },
    );
});
