import {fireEvent, render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';

import {SiteNavigation} from './index';
import {type StandardNavigation, isStandardNavigation} from './model';

const link = {type: 'link', url: 'about', text: 'Relative'} as const;
const navigation = {
    logo: {
        url: '/',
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

    it.each([
        true,
        {},
        {footer: {}},
        {logo: {dark: {icon: 'dark.png'}}},
        {logo: {icon: 'data:text/html,test'}},
        {header: {leftItems: [{type: 'button'}]}},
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
        expect(logo.querySelector('img')).toHaveAttribute('src', 'light.jpg');
        expect(getByRole('link', {name: 'Relative'})).toHaveAttribute('href', 'about');
        expect(getByRole('link', {name: 'Absolute'})).toHaveAttribute('href', '/about');
        const search = getByRole('searchbox');

        rerender(view('dark'));
        expect(logo.querySelector('img')).toHaveAttribute('src', 'dark.jpg');
        expect(getByRole('searchbox')).toBe(search);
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
