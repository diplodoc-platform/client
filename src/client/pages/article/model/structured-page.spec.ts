import {describe, expect, it} from 'vitest';

import {prepareStructuredPage} from './structured-page';

describe('prepareStructuredPage', () => {
    it('preserves public Leading content, including nested links and prepared descriptions', () => {
        const links = [
            {
                title: 'Group',
                imgSrc: '/project/image.png',
                links: [{title: 'Read', href: '../en/page?version=1#about', target: '_blank'}],
            },
        ];
        const data = {title: 'Guide', description: ['<b>Welcome</b>', 'Next'], links};

        expect(
            prepareStructuredPage({...data, meta: {category: 'guide'}, config: {}}),
        ).toStrictEqual({
            kind: 'leading',
            data,
        });
        expect(
            prepareStructuredPage({title: data.title, links: [{...links[0], hostLabel: 'Guide'}]}),
        ).toStrictEqual({
            kind: 'leading',
            data: {title: data.title, links},
        });
    });

    it('chooses Constructor before Leading and keeps native block data and options', () => {
        const blocks = [
            {type: 'header-block', title: '<p>Guide</p>'},
            {
                type: 'card-layout-block',
                children: [{type: 'image-card', image: '/project/image.png'}],
            },
            {type: 'questions-block', items: [{title: 'Example', text: '<p>Answer</p>'}]},
        ];
        const background = {light: {color: '#fff'}, dark: {color: '#111'}};
        expect(
            prepareStructuredPage({
                blocks,
                links: [],
                title: 'Optional',
                animated: false,
                background,
                hostLabel: 'Guide',
            }),
        ).toStrictEqual({
            kind: 'constructor',
            data: {blocks, animated: false, background},
        });
    });

    it('leaves fullscreen pages to the host unless its layout supports them', () => {
        const page = {fullScreen: true, blocks: [{type: 'header-block'}]};
        expect(prepareStructuredPage(page)).toBeUndefined();
        expect(prepareStructuredPage(page, {allowFullScreen: false})).toBeUndefined();
        expect(
            prepareStructuredPage({...page, fullScreen: 'yes'}, {allowFullScreen: true}),
        ).toBeUndefined();
        expect(
            prepareStructuredPage(
                {title: 'Guide', links: [], fullScreen: true},
                {allowFullScreen: true},
            ),
        ).toBeUndefined();
    });

    it('keeps the fullscreen layout flag separate from the Page Constructor data', () => {
        const data = {blocks: [{type: 'hero-block', title: 'Welcome'}], animated: true};
        const page = prepareStructuredPage({...data, fullScreen: true}, {allowFullScreen: true});

        expect(page).toStrictEqual({kind: 'constructor', data, fullScreen: true});
        expect(JSON.parse(JSON.stringify(page))).toStrictEqual(page);
        expect(prepareStructuredPage({...data, fullScreen: false})).toStrictEqual(
            prepareStructuredPage(data),
        );
    });

    it.each([
        {title: 'Guide', links: [{title: 'Group', links: [{title: 'A', href: 'a'}]}]},
        {blocks: [{type: 'content-layout-block', textContent: {text: '<p>Text</p>'}}]},
    ])('round-trips optional properties through a hydrated JSON page (%j)', (data) => {
        const page = prepareStructuredPage(data);

        expect(page).toStrictEqual(JSON.parse(JSON.stringify(page)));
    });

    it.each([
        {html: '<h1>Markdown</h1>'},
        {title: 'Custom page', links: [], customWidget: {text: 'Host content'}},
        {title: 'Guide', links: [{title: 'Parent', links: [{title: 'Child', href: 100}]}]},
        {blocks: {}, title: 'Not a leading page', links: []},
        {blocks: []},
        {blocks: [{type: 'header-block', loadable: {source: 'private'}}]},
        {blocks: [{type: 'filter-block', items: [{card: {type: 'private-card'}}]}]},
        {blocks: [{type: 'card-layout-block', children: [{type: 'private-card'}]}]},
        {blocks: [{type: 'private-block'}]},
        {blocks: [{type: 'map-block'}]},
        {blocks: [{type: 'hero-block'}], navigation: {}},
        {blocks: [{type: 'hero-block'}], fullScreen: 'yes'},
        {title: 'Guide', links: [], fullScreen: true},
        {blocks: [{type: 'hero-block'}], menu: {title: 'Custom menu'}},
    ])('leaves incompatible data to the host (%j)', (data) => {
        expect(prepareStructuredPage(data)).toBeUndefined();
    });
});
