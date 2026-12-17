import {readFileSync} from 'node:fs';
import {fireEvent, render} from '@testing-library/react';
import {describe, expect, it} from 'vitest';

import {UIKitProvider} from '@/client/shared/uikit';
import {SearchForm} from '@/client/widgets/search-form';

import {SiteNavigation} from './index';
import styles from './site-navigation.module.css';

// jsdom evaluates screen rules but does not implement viewport or scripting queries.
function mobileStyles(scripting: boolean) {
    return readFileSync('src/client/widgets/site-navigation/site-navigation.module.css', 'utf8')
        .replace(/\.([a-zA-Z]+)\b/g, (selector) => '.' + styles[selector.slice(1)])
        .replace(/@media \(max-width: (\d+)px\)( and \(scripting: none\))?/g, (_, max, noScript) =>
            390 <= Number(max) && !(noScript && scripting) ? '@media screen' : '@media print',
        );
}

describe('Mobile site header', () => {
    it.each([false, true])(
        'keeps links and GET search accessible without scripts (trailing search %s)',
        (trailing) => {
            const view = (scripting: boolean) => (
                <UIKitProvider lang="en">
                    <style>{mobileStyles(scripting)}</style>
                    <SiteNavigation
                        showLayout
                        navigation={{
                            header: {
                                leftItems: [{type: 'link', url: '/guide', text: 'Guide'}],
                                rightItems: trailing ? [{type: 'controls'}, {type: 'search'}] : [],
                            },
                        }}
                        search={<SearchForm href="/find?scope=docs" />}
                    />
                </UIKitProvider>
            );
            const page = render(view(false));
            const link = page.getByRole('link', {name: 'Guide'});
            const form = page.getByRole('search');
            expect(link).toBeVisible();
            expect(form).toHaveAttribute('method', 'get');
            expect(form).toHaveAttribute('action', '/find?scope=docs');
            expect(page.getByRole('searchbox')).toBeVisible();
            expect(page.getByRole('button', {name: 'Search'})).toHaveAttribute('type', 'submit');
            expect(page.queryByRole('button', {name: 'Menu'})).toBeNull();

            page.rerender(view(true));
            expect(link).not.toBeVisible();
            expect(form).not.toBeVisible();
            expect(page.getByRole('button', {name: 'Menu'})).toBeVisible();
            expect(page.getByRole('button', {name: 'Search'})).toHaveAttribute(
                'aria-expanded',
                'false',
            );
            fireEvent.click(page.getByRole('button', {name: 'Menu'}));
            expect(link).toBeVisible();
            fireEvent.click(page.getByRole('button', {name: 'Search'}));
            expect(form).toBeVisible();
            expect(link).not.toBeVisible();
        },
    );
});
