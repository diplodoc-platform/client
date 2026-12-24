import {describe, expect, it} from 'vitest';

import {applyStaticEmbed} from './embed';

function withFrame<T>(search: string, check: (frame: Window, root: HTMLElement) => T) {
    const iframe = document.createElement('iframe');
    iframe.src = '/article.html' + search;
    document.body.append(iframe);

    try {
        const frame = iframe.contentWindow;
        if (!frame) throw new Error('Missing iframe window');

        const doc = frame.document;
        const root = doc.documentElement ?? doc.appendChild(doc.createElement('html'));
        return check(frame, root);
    } finally {
        iframe.remove();
    }
}

function openFrame(search: string, renderer = 'new-cli', pdf = false) {
    return withFrame(search, (frame, root) => {
        const {dataset} = root;
        dataset.clientRenderer = renderer;
        if (pdf) dataset.pdfPage = 'true';

        const embedded = applyStaticEmbed(frame);
        expect(dataset.staticEmbed).toBe(embedded ? 'true' : undefined);
        return embedded;
    });
}

describe('static iframe layout', () => {
    it('honors the docs-iframe URL inside a frame', () => {
        expect(openFrame('?embed=true&embed-theme=light&embed-feedback=false#intro')).toBe(true);
    });

    it.each([
        '',
        '?embed',
        '?embed=',
        '?embed=1',
        '?Embed=true',
        '?embed=true+',
        '?embed-theme=light&embed-feedback=false#embed=true',
        '?embed=false&embed=true',
        '?embed=true&%65mbed=true',
        '?embed=true&embed',
        '?embed=false',
        '?embed=True',
        '?embed=true&embed=false',
        '?embed=true&embed=true',
    ])('preserves standalone layout for %s', (search) => {
        expect(openFrame(search)).toBe(false);
    });

    it('rechecks the URL when hydrating a prepainted document', () => {
        withFrame('?embed=true', (frame, root) => {
            const {dataset} = root;
            dataset.clientRenderer = 'new-cli';
            expect(applyStaticEmbed(frame)).toBe(true);

            frame.history.replaceState(null, '', '?embed=true&embed=false');
            expect(applyStaticEmbed(frame)).toBe(false);
            expect(dataset.staticEmbed).toBeUndefined();
        });
    });

    it('excludes other renderers and PDF pages', () => {
        expect(openFrame('?embed=true', 'viewer')).toBe(false);
        expect(openFrame('?embed=true', 'new-cli', true)).toBe(false);
    });

    it('keeps a direct link standalone even with embed=true', () => {
        const original = window.location.href;
        const root = document.documentElement;
        const renderer = root.dataset.clientRenderer;
        try {
            window.history.replaceState(null, '', '?embed=true');
            root.dataset.clientRenderer = 'new-cli';
            expect(applyStaticEmbed(window)).toBe(false);
            expect(root.dataset.staticEmbed).toBeUndefined();
        } finally {
            window.history.replaceState(null, '', original);
            if (renderer === undefined) delete root.dataset.clientRenderer;
            else root.dataset.clientRenderer = renderer;
        }
    });
});
