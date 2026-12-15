import {describe, expect, it} from 'vitest';

import {staticLanguageUrl} from './language-control';

describe('Static language links', () => {
    it('changes the publication language without rewriting host directories, query or hash', () => {
        expect(
            staticLanguageUrl('https://docs.example/qa/ru/guide.html?t=ru#top', 'ru', 'en'),
        ).toBe('https://docs.example/qa/en/guide.html?t=ru#top');
        expect(staticLanguageUrl('file:///docs/ru/guide.html', 'ru', 'fr')).toBe(
            'file:///docs/fr/guide.html',
        );
    });

    it('honours explicit destinations and region domains', () => {
        expect(
            staticLanguageUrl('https://docs.ru/ru/a', 'ru', 'en', {
                href: 'https://example.org/help',
            }),
        ).toBe('https://example.org/help');
        expect(staticLanguageUrl('https://docs.ru/ru/a', 'ru', 'en', {tld: 'com'})).toBe(
            'https://docs.com/en/a',
        );
    });
});
