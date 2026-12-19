import {createElement} from 'react';
import {render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';

import {type Language, StandardLanguageControl} from '../client/standard';
import {type ArticleAlternate, usePage} from '../client/ui';
import {staticRouting} from './application';
import {StaticLanguageControl, staticLanguageUrl} from './language-control';

vi.mock('../client/ui', () => ({usePage: vi.fn()}));
vi.mock('../client/standard', () => ({StandardLanguageControl: vi.fn(() => null)}));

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

describe('Static language control', () => {
    const base = document.createElement('base');
    const replace = vi.fn();

    afterEach(() => {
        base.remove();
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    function control(
        alternates: ArticleAlternate[],
        langs: Language[] = ['ru', 'en'],
        canonical = 'ru/guide.html',
        root = 'https://docs.test/project/',
    ) {
        base.href = root;
        document.head.prepend(base);
        const current = new URL('ru/guide.html?view=full#intro', root);
        vi.stubGlobal('location', Object.assign(current, {replace}));
        vi.mocked(usePage).mockReturnValue({article: {metadata: {canonical, alternates}}});
        render(createElement(StaticLanguageControl, {langs, lang: 'ru', routing: staticRouting}));
        return vi.mocked(StandardLanguageControl).mock.calls[0][0];
    }

    it('enables a relative alternate without hrefLang and follows its actual path from the base', () => {
        const {availableLangs, onChangeLang} = control([{href: 'en/translated.html'}]);
        expect(availableLangs).toEqual(['ru', 'en']);
        onChangeLang('en');
        expect(replace).toHaveBeenCalledWith(
            'https://docs.test/project/en/translated.html?view=full#intro',
        );
    });

    it('ignores a language directory above the publication root', () => {
        const {availableLangs, onChangeLang} = control(
            [{href: 'en/guide.html'}],
            ['ru', 'en', 'fr'],
            'ru/guide.html',
            'https://docs.test/fr/project/',
        );
        expect(availableLangs).toEqual(['ru', 'en']);
        onChangeLang('en');
        expect(replace).toHaveBeenCalledWith(
            'https://docs.test/fr/project/en/guide.html?view=full#intro',
        );
    });

    it('matches a configured locale in an absolute path and keeps the alternate query and hash', () => {
        const href = 'https://example.org/docs/en-US/guide.html?x=1#other';
        const {availableLangs, onChangeLang} = control(
            [{href, type: 'text/html'}],
            ['ru', {lang: 'en-US'}, 'en'],
        );
        expect(availableLangs).toEqual(['ru', 'en-US']);
        onChangeLang('en-US');
        expect(replace).toHaveBeenCalledWith(href);
    });

    it('does not forward the current query or fragment to a different origin', () => {
        const href = 'https://other.test/en/translation.html';
        const {onChangeLang} = control([{href, hrefLang: 'en'}]);
        onChangeLang('en');
        expect(replace).toHaveBeenCalledWith(href);
    });

    it('prefers explicit hrefLang over path matches', () => {
        const {availableLangs, onChangeLang} = control(
            [
                {href: 'en/guess.html'},
                {href: 'fr/translation.html', hrefLang: 'en'},
                {href: 'second.html', hrefLang: 'en'},
            ],
            ['ru', 'en', 'fr'],
        );
        expect(availableLangs).toEqual(['ru', 'en']);
        onChangeLang('en');
        expect(replace).toHaveBeenCalledWith(
            'https://docs.test/project/fr/translation.html?view=full#intro',
        );
    });

    it('excludes unsafe, malformed and non-page alternates even with an explicit language', () => {
        const {availableLangs, onChangeLang} = control([
            {href: ' java\nscript:alert(1)', hrefLang: 'en'},
            {href: 'data:text/html,test', hrefLang: 'en'},
            {href: 'https://[bad/en/'},
            {href: 'file:///en/guide.html'},
            {href: 'ftp://example.org/en/guide.html'},
            {href: 'en/guide.md?x=1'},
            {href: 'en/guide%2Emarkdown'},
            {href: 'en/guide.YAML#title'},
            {href: 'en/guide.yml'},
            {href: 'en/feed.rss'},
            {href: 'en/guide', type: 'text/markdown'},
            {href: 'en/guide', type: 'application/yaml', hrefLang: 'en'},
            {href: 'en/feed', type: 'application/rss+xml'},
            {href: 'https://en.example.org/english/guide.html?lang=en#/en/'},
        ]);
        expect(availableLangs).toEqual(['ru']);
        onChangeLang('en');
        expect(replace).not.toHaveBeenCalled();
    });

    it('retains explicit destinations and region switching ahead of alternate paths', () => {
        const {onChangeLang} = control([{href: 'en/translated.html'}]);
        onChangeLang('en', {href: 'data:text/html,test'});
        expect(replace).not.toHaveBeenCalled();
        onChangeLang('en', {href: 'https://example.org/help'});
        expect(replace).toHaveBeenLastCalledWith('https://example.org/help');
        onChangeLang('en', {tld: 'fr'});
        expect(replace).toHaveBeenLastCalledWith('https://docs.fr/project/en/guide.html');
    });

    it('keeps unrestricted switching without a canonical and supports local publications', () => {
        const {availableLangs, onChangeLang} = control(
            [{href: 'en/local.html'}],
            ['ru', 'en', 'fr'],
            '',
            'file:///docs/',
        );
        expect(availableLangs).toEqual([]);
        onChangeLang('en');
        expect(replace).toHaveBeenCalledWith('file:///docs/en/local.html?view=full#intro');
        onChangeLang('fr');
        expect(replace).toHaveBeenCalledWith('file:///docs/fr/guide.html?view=full#intro');
    });
});
