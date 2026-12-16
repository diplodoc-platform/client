import {fireEvent, render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';

import {SiteNavigation} from './index';
import {type StandardNavigation, isStandardNavigation} from './model';

const link = {type: 'link', url: 'about', text: 'Relative'} as const;
const navigation = {
    logo: {
        url: '/',
        urlTitle: 'Back to home',
        light: {icon: 'light.jpg', text: 'Docs'},
        dark: {icon: 'dark.jpg', text: 'Docs'},
    },
    header: {
        leftItems: [
            link,
            {type: 'link', text: 'Absolute', url: '/about'},
            {type: 'dropdown', text: 'More', items: [{...link, target: '_blank', text: 'Details'}]},
        ],
    },
} as const satisfies StandardNavigation;

describe('Site navigation', () => {
    it('keeps one search input and the host controls when the mobile panel opens', () => {
        const {getAllByRole, getByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation
                    showLayout
                    navigation={navigation}
                    headerControls={<button type="button">Version</button>}
                    search={<input type="search" />}
                />
            </UIKitProvider>,
        );

        const input = getByRole('searchbox');
        const trigger = getByRole('button', {name: 'Search'});
        fireEvent.click(trigger);

        expect(trigger).toHaveAttribute('aria-expanded', 'true');
        expect(getAllByRole('searchbox')).toEqual([input]);
        expect(getByRole('button', {name: 'Version'})).toBeInTheDocument();
    });

    it('accepts a themed logo, dropdown and a single settings control', () => {
        expect(
            isStandardNavigation({
                ...navigation,
                header: {
                    ...navigation.header,
                    rightItems: [{type: 'controls'}],
                },
            }),
        ).toBe(true);
        expect(isStandardNavigation({logo: {icon: 'icon.png', text: 'Docs'}})).toBe(true);
    });

    it('supports a home URL without a picture, link titles and pre-filtered conditions', () => {
        const site = {
            logo: {url: './', urlTitle: 'Open home'},
            header: {
                leftItems: [{...link, urlTitle: 'Open docs', when: 'showDocs'}],
                rightItems: [{type: 'search'}, {type: 'controls'}],
            },
        } as const;

        expect(isStandardNavigation(site)).toBe(true);
        const {getByRole, queryByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation navigation={site} showLayout search={<input type="search" />} />
            </UIKitProvider>,
        );
        expect(getByRole('link', {name: 'Home'})).toHaveAttribute('href', './');
        expect(getByRole('link', {name: 'Home'})).toHaveAttribute('title', 'Open home');
        expect(queryByRole('img')).toBeNull();
        expect(getByRole('link', {name: 'Relative'})).toHaveAttribute('title', 'Open docs');
        expect(getByRole('searchbox')).toBeVisible();
    });

    it('renders navigation buttons and decorative icons as native links', () => {
        const site = {
            header: {
                rightItems: [
                    {...link, icon: 'images/site.svg'},
                    {type: 'controls'},
                    {...link, type: 'button', text: 'Browse', theme: 'normal'},
                    {
                        ...link,
                        type: 'button',
                        text: 'Sign in',
                        theme: 'monochrome',
                        target: '_blank',
                    },
                ],
            },
        } as const;

        expect(isStandardNavigation(site)).toBe(true);
        const {getByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation
                    navigation={site}
                    languageControl={<button>Language</button>}
                    showLayout
                />
            </UIKitProvider>,
        );

        const relative = getByRole('link', {name: 'Relative'});
        const image = relative.querySelector('img');
        expect(image).toHaveAttribute('src', 'images/site.svg');
        expect(image).toHaveAttribute('alt', '');
        expect(getByRole('link', {name: 'Browse'})).toHaveClass('g-button_view_normal');

        const signIn = getByRole('link', {name: 'Sign in'});
        expect(signIn).toHaveClass('g-button_view_contrast');

        const language = getByRole('button', {name: 'Language'});
        expect(language.compareDocumentPosition(signIn)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(language.compareDocumentPosition(relative)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
        expect(signIn).toHaveAttribute('href', 'about');
        expect(signIn).toHaveAttribute('rel', 'noopener noreferrer');
    });

    it('supports an included footer alongside the header or on its own', () => {
        const footer = {
            withDivider: true,
            copyright: 'My Company',
            moreButtonTitle: 'See more',
            menuItems: [
                {text: 'Help', url: 'ru/help/'},
                {text: 'Status', url: 'https://example.org/status', target: '_blank'},
            ],
        };
        expect(isStandardNavigation({...navigation, footer})).toBe(true);
        expect(isStandardNavigation({footer})).toBe(true);
        expect(isStandardNavigation({footer: {view: 'clear', copyright: '2025'}})).toBe(true);
    });

    it('renders grouped publication links, version labels and a light-only logo in dark mode', () => {
        const site = {
            logo: {light: {icon: 'docs.svg', type: 'link', url: '/docs', urlTitle: 'Home'}},
            header: {
                leftItems: [
                    {type: 'link', href: 'start', text: 'Start'},
                    {
                        type: 'dropdown',
                        text: 'More',
                        when: 'version',
                        items: [
                            {
                                type: 'column',
                                items: [
                                    {
                                        type: 'section',
                                        title: 'Services',
                                        items: [{...link, target: '_blank'}],
                                    },
                                    {type: 'section', items: [{text: 'FAQ', href: 'faq'}]},
                                ],
                            },
                        ],
                    },
                    {type: 'dropdown', text: 'Other', items: [{text: 'Help', url: 'help'}]},
                ],
                rightItems: [
                    {type: 'label', theme: 'utility', text: 'v3', when: true},
                    {type: 'button', text: 'Sign in', size: 'l', theme: 'action', url: '/login'},
                ],
            },
        } as const satisfies StandardNavigation;

        expect(isStandardNavigation(site)).toBe(true);
        const {getByRole, getByText} = render(
            <UIKitProvider lang="en" theme="dark">
                <SiteNavigation navigation={site} showLayout />
            </UIKitProvider>,
        );

        expect(getByRole('link', {name: 'Home'})).toHaveAttribute('href', '/docs');
        expect(getByRole('img')).toHaveAttribute('src', 'docs.svg');
        expect(getByRole('link', {name: 'Start'})).toHaveAttribute('href', 'start');
        expect(getByText('v3')).toBeInTheDocument();
        expect(getByRole('link', {name: 'Sign in'})).toHaveAttribute('href', '/login');

        fireEvent.click(getByText('More'));
        expect(getByText('Services')).toBeVisible();
        expect(getByRole('link', {name: 'Relative'})).toHaveAttribute('rel', 'noopener noreferrer');
        expect(getByRole('link', {name: 'FAQ'})).toHaveAttribute('href', 'faq');
        fireEvent.click(getByText('Other'));
        expect(getByRole('link', {name: 'Help'})).toHaveAttribute('href', 'help');
    });

    it('keeps links, sections and buttons in column order', () => {
        const site = {
            header: {
                leftItems: [
                    {
                        type: 'dropdown',
                        text: 'Products',
                        items: [
                            {
                                type: 'column',
                                items: [
                                    {...link, target: '_blank'},
                                    {type: 'section', items: [{text: 'Pricing', href: 'pricing'}]},
                                ],
                            },
                            {
                                type: 'column',
                                items: [{type: 'button', text: 'Browse all', url: 'products'}],
                            },
                        ],
                    },
                ],
            },
        } as const satisfies StandardNavigation;

        expect(isStandardNavigation(site)).toBe(true);

        const {getByRole, getByText, getAllByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation navigation={site} showLayout />
            </UIKitProvider>,
        );

        fireEvent.click(getByText('Products'));
        expect(getAllByRole('link').map((item) => item.getAttribute('href'))).toEqual([
            'about',
            'pricing',
            'products',
        ]);
        expect(getByRole('link', {name: 'Relative'})).toHaveAttribute('rel', 'noopener noreferrer');
        expect(getByRole('link', {name: 'Browse all'})).toHaveClass('g-button');
    });

    it.each([
        {...link, url: 'file:///outside'},
        {...link, type: 'button', url: 'data:text/html,test'},
        {...link, type: 'button', href: 'duplicate'},
        {...link, type: 'button', theme: 'unknown'},
        {type: 'controls'},
        {type: 'column', items: [link]},
    ])('rejects invalid column items %o', (item) => {
        const column = {type: 'column', items: [item]};
        const dropdown = {type: 'dropdown', text: 'More', items: [column]};

        expect(isStandardNavigation({header: {leftItems: [dropdown]}})).toBe(false);
    });

    it.each([
        {logo: {light: {icon: 'ok', url: 'file:///outside'}}},
        {logo: {light: {icon: 'ok'}, dark: {icon: 'data:text/html,test'}}},
        {header: {leftItems: [{...link, href: 'other'}]}},
        {header: {rightItems: [{type: 'label', theme: 'unknown', text: 'v3'}]}},
        {header: {leftItems: [{...link, type: 'button', size: 'unknown'}]}},
        {
            header: {
                leftItems: [
                    {
                        type: 'dropdown',
                        text: 'More',
                        items: [{text: 'Bad', href: 'file:///outside'}],
                    },
                ],
            },
        },
        {
            header: {
                leftItems: [
                    {
                        type: 'dropdown',
                        text: 'More',
                        items: [
                            {
                                type: 'column',
                                items: [
                                    {type: 'section', items: [{...link, url: 'data:text/html,x'}]},
                                ],
                            },
                        ],
                    },
                ],
            },
        },
        true,
        {},
        {footer: {}},
        {footer: {menuItems: [{text: 'Help', url: 'data:text/html,test'}]}},
        {logo: {url: 'data:text/html,test'}},
        {logo: {}},
        {logo: {url: '/', urlTitle: 1}},
        {logo: {...navigation.logo, urlTitle: false}},
        {logo: {...navigation.logo, light: {text: 'Docs', urlTitle: 'Nested'}}},
        {header: {leftItems: [{...link, urlTitle: 1}]}},
        {header: {leftItems: [{type: 'search'}, {type: 'search'}]}},
        {logo: {dark: {icon: 'dark.png'}}},
        {logo: {icon: 'data:text/html,test'}},
        {header: {leftItems: [{type: 'button'}]}},
        {header: {leftItems: [{...link, type: 'button', theme: 'unknown'}]}},
        {header: {leftItems: [{...link, type: 'button', url: 'file:///outside'}]}},
        {header: {rightItems: [{...link, icon: 'data:text/html,invalid'}]}},
        {header: {leftItems: [{...link, theme: 'normal'}]}},
        {header: {leftItems: [{type: 'controls'}, {type: 'controls'}]}},
        {
            header: {
                rightItems: [
                    {type: 'dropdown', text: 'More', items: [{...link, url: 'file:///outside'}]},
                ],
            },
        },
    ])('declines unsupported or malformed data %j', (value) => {
        expect(isStandardNavigation(value)).toBe(false);
    });

    it('keeps native link paths, switches the logo with the theme and uses one search slot', () => {
        const view = (theme: 'light' | 'dark') => (
            <UIKitProvider theme={theme}>
                <SiteNavigation
                    navigation={navigation}
                    showLayout
                    search={<input type="search" />}
                />
            </UIKitProvider>
        );
        const {getByRole, rerender} = render(view('light'));
        const logo = getByRole('link', {name: 'Docs'});
        expect(logo).toHaveAttribute('href', '/');
        expect(logo).toHaveAttribute('title', 'Back to home');
        expect(logo.querySelector('img')).toHaveAttribute('src', 'light.jpg');
        expect(getByRole('link', {name: 'Relative'})).toHaveAttribute('href', 'about');
        expect(getByRole('link', {name: 'Absolute'})).toHaveAttribute('href', '/about');
        const search = getByRole('searchbox');

        rerender(view('dark'));
        expect(logo.querySelector('img')).toHaveAttribute('src', 'dark.jpg');
        expect(getByRole('searchbox')).toBe(search);
    });

    it('keeps host controls outside the collapsed menu and leaves their events to the host', () => {
        const {getByRole, getByText} = render(
            <UIKitProvider lang="en">
                <SiteNavigation
                    navigation={navigation}
                    showLayout
                    headerControls={
                        <details>
                            <summary>Version</summary>
                            <a href="/stable/">Stable</a>
                        </details>
                    }
                />
            </UIKitProvider>,
        );
        const menu = getByRole('button', {name: 'Menu'});
        const panel = document.getElementById(menu.getAttribute('aria-controls') ?? '');
        const summary = getByText('Version');

        expect(menu).toHaveAttribute('aria-expanded', 'false');
        expect(panel).not.toContainElement(summary);
        fireEvent.click(summary);
        fireEvent.pointerDown(document.body);
        expect(summary.closest('details')).toHaveAttribute('open');
    });

    it('uses the same search field on mobile and returns focus on Escape or close', () => {
        const {getByRole, getAllByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation
                    navigation={navigation}
                    showLayout
                    search={
                        <form>
                            <input type="hidden" name="version" value="stable" />
                            <input type="search" defaultValue="guide" />
                        </form>
                    }
                />
            </UIKitProvider>,
        );
        const open = getByRole('button', {name: 'Search'});
        const field = getByRole('searchbox');
        const menu = getByRole('button', {name: 'Menu'});

        fireEvent.click(menu);
        expect(getByRole('link', {name: 'Relative'})).toHaveFocus();
        fireEvent.click(open);
        expect(menu).toHaveAttribute('aria-expanded', 'false');
        expect(open).toHaveAttribute('aria-expanded', 'true');
        expect(field).toHaveFocus();

        fireEvent.keyDown(field, {key: 'Escape'});
        expect(open).toHaveFocus();
        expect(open).toHaveAttribute('aria-expanded', 'false');

        fireEvent.click(open);
        expect(getAllByRole('searchbox')).toEqual([field]);
        expect(field).toHaveValue('guide');
        fireEvent.click(getByRole('button', {name: 'Close search'}));
        expect(open).toHaveFocus();
        expect(open).toHaveAttribute('aria-expanded', 'false');
    });

    it('keeps the version visible while grouping reading and language controls in the menu', () => {
        const {getByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation
                    navigation={{header: {rightItems: [{type: 'controls'}, {type: 'search'}]}}}
                    showLayout
                    headerControls={<button>Version</button>}
                    languageControl={<button>Language</button>}
                    search={<input type="search" />}
                />
            </UIKitProvider>,
        );
        const menu = getByRole('button', {name: 'Menu'});
        const panel = document.getElementById(menu.getAttribute('aria-controls') ?? '');

        expect(panel).not.toContainElement(getByRole('button', {name: 'Version'}));
        expect(panel).toContainElement(getByRole('button', {name: 'Language'}));
        expect(getByRole('navigation')).toHaveAttribute('data-trailing-search', 'true');
        fireEvent.click(menu);
        expect(getByRole('button', {name: 'Language'})).toHaveFocus();
        fireEvent.pointerDown(document.body);
        expect(menu).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes the dropdown before the mobile menu and restores keyboard focus', () => {
        const {getByText, getByRole} = render(
            <UIKitProvider lang="en">
                <SiteNavigation navigation={navigation} showLayout />
            </UIKitProvider>,
        );
        const toggle = getByRole('button', {name: 'Menu'});
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');

        const summary = getByText('More');
        fireEvent.click(summary);
        const details = summary.closest('details');
        expect(details).toHaveAttribute('open');
        const child = getByText('Details');
        expect(child).toHaveAttribute('rel', 'noopener noreferrer');
        fireEvent.keyDown(child, {key: 'Escape'});
        expect(details).not.toHaveAttribute('open');
        expect(summary).toHaveFocus();
        expect(toggle).toHaveAttribute('aria-expanded', 'true');

        fireEvent.keyDown(summary, {key: 'Escape'});
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        expect(toggle).toHaveFocus();

        fireEvent.click(toggle);
        fireEvent.click(summary);
        fireEvent.pointerDown(document.body);
        expect(details).not.toHaveAttribute('open');
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
    });
});
