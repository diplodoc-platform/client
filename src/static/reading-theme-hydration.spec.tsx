import {act} from '@testing-library/react';
import {useContext} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {afterEach, expect, it, vi} from 'vitest';

import {createApplicationScope} from '../client/app/lib/application/application-scope';
import {CoreProviders} from '../client/app/ui/root-provider';
import {createStandardRootProvider} from '../client/app/ui/root-provider/standard-root-provider';
import {useThemeValue} from '../client/shared/uikit';
import {ReadingThemeContext, useReadingBodyTheme} from '../client/shared/reading-theme';
import {SiteNavigation} from '../client/widgets/site-navigation';
import {applyStaticReadingTheme, staticReadingTheme} from './reading-theme';

const Provider = createStandardRootProvider(staticReadingTheme);
const logo = {
    alt: 'Logo',
    light: {icon: {desktop: 'light.svg', mobile: 'light-mobile.svg'}},
    dark: {icon: {desktop: 'dark.svg', mobile: 'dark-mobile.svg'}},
};

function Page() {
    return (
        <Provider CoreProvider={CoreProviders} scope={createApplicationScope()}>
            <Content />
        </Provider>
    );
}

function Content() {
    const theme = useThemeValue();
    const settings = useContext(ReadingThemeContext);
    const bodyTheme = useReadingBodyTheme(theme);
    return (
        <html data-client-renderer="new-cli">
            <head>
                <script nonce="test" src="early.js" />
            </head>
            <body className={`g-root g-root_theme_${bodyTheme} desktop`}>
                <SiteNavigation navigation={{logo}} showLayout />
                <button onClick={() => settings?.onChange('light')}>Light</button>
            </body>
        </html>
    );
}

afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.restoreAllMocks();
});

it('prepaints only the static body and hydrates light markup before updating the logo', async () => {
    sessionStorage.setItem('theme', 'dark');
    const html = renderToString(<Page />);
    document.open();
    document.write(html);
    document.close();

    const body = document.body;
    const image = body.querySelector('img');
    const source = body.querySelector('picture > source');
    body.remove();
    applyStaticReadingTheme();
    document.documentElement.append(body);
    await Promise.resolve();
    expect(body.className).toBe('g-root g-root_theme_dark desktop');
    expect(image).toHaveAttribute('src', 'light.svg');
    expect(image).toHaveAttribute('alt', 'Logo');
    expect(source).toHaveAttribute('media', '(max-width: 577px)');
    expect(source).toHaveAttribute('srcset', 'light-mobile.svg');
    expect(document.scripts).toHaveLength(1);
    expect(document.scripts[0].nonce).toBe('test');
    expect(localStorage.length).toBe(0);

    const error = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(document, <Page />, {onRecoverableError}));
    try {
        expect(error).not.toHaveBeenCalled();
        expect(onRecoverableError).not.toHaveBeenCalled();
        expect(document.body).toBe(body);
        expect(document.querySelector('img')).toBe(image);
        expect(document.querySelector('picture > source')).toBe(source);
        expect(image).toHaveAttribute('src', 'dark.svg');
        expect(source).toHaveAttribute('srcset', 'dark-mobile.svg');
        expect(body).toHaveClass('g-root_theme_dark');
        act(() => body.querySelector('button')?.click());
        expect(body).toHaveClass('g-root_theme_light');
        expect(image).toHaveAttribute('src', 'light.svg');
        expect(source).toHaveAttribute('srcset', 'light-mobile.svg');
    } finally {
        await act(async () => root.unmount());
    }
});
