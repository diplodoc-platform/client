import type {StandardFeatures} from '../client/standard';

import {describe, expect, it} from 'vitest';

import {prepareStaticFeatures} from './features';

describe('static reader controls', () => {
    it('places a PDF link in the TOC by default', () => {
        expect(prepareStaticFeatures({pdf: {href: 'guide.pdf'}})).toEqual({
            pdf: {href: 'guide.pdf', position: 'toc'},
        });
    });

    it.each(['S', 'M', 'L'] as const)('preserves prepared features with PDF size %s', (size) => {
        const features: StandardFeatures = {
            pdf: {href: 'guide.pdf', position: 'header', size, icon: 'icon.svg'},
            tocLabel: {title: 'Preview', description: 'Limited access', theme: 'info'},
            feedback: {url: '/feedback', page: 'guide'},
            neuroExpert: {type: 'widget'},
            analytics: {metrika: [{id: 42}]},
        };

        expect(prepareStaticFeatures(features)).toStrictEqual(features);
    });

    it.each([
        ['m', 'S'],
        ['l', 'M'],
        ['xl', 'L'],
    ])('normalizes the Components PDF size %s to %s before transfer', (size, expected) => {
        const pdf = {href: 'guide.pdf', position: 'header', icon: 'icon.svg'};

        expect(prepareStaticFeatures({pdf: {...pdf, size}}, false)).toStrictEqual({
            pdf: {...pdf, size: expected},
        });
    });

    it('discards unknown styling and unrelated configuration before transfer', () => {
        const options = {
            pdf: {href: 'guide.pdf', position: 'aside', size: 'XL', icon: '', private: true},
            tocLabel: {title: 'Preview', description: '', theme: 'custom', private: true},
            private: true,
        };

        expect(prepareStaticFeatures(options)).toStrictEqual({
            pdf: {href: 'guide.pdf', position: 'toc'},
            tocLabel: {title: 'Preview'},
        });
    });

    it('applies the PDF default before hiding TOC controls on a single page', () => {
        const options = {
            pdf: {href: 'guide.pdf'},
            tocLabel: {title: 'Preview'},
            feedback: {url: '/feedback', page: 'guide'},
        };

        expect(prepareStaticFeatures(options, false, true)).toBeUndefined();

        const pdf = {...options.pdf, position: 'header'};
        expect(prepareStaticFeatures({...options, pdf}, false, true)).toStrictEqual({pdf});
    });

    it('omits empty controls and an empty set of features', () => {
        expect(prepareStaticFeatures(undefined)).toBeUndefined();
        expect(prepareStaticFeatures({})).toBeUndefined();
        expect(prepareStaticFeatures({pdf: {href: ''}, tocLabel: {title: ''}})).toBeUndefined();
    });
});
