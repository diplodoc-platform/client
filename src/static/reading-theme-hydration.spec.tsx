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
import {applyStaticReadingTheme, staticReadingTheme} from './reading-theme';

const Provider = createStandardRootProvider(staticReadingTheme);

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
                <img alt="Logo" src={`${theme}.svg`} />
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
    const logo = body.querySelector('img');
    body.remove();
    applyStaticReadingTheme();
    document.documentElement.append(body);
    await Promise.resolve();
    expect(body.className).toBe('g-root g-root_theme_dark desktop');
    expect(logo).toHaveAttribute('src', 'light.svg');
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
        expect(document.querySelector('img')).toBe(logo);
        expect(logo).toHaveAttribute('src', 'dark.svg');
        expect(body).toHaveClass('g-root_theme_dark');
        act(() => body.querySelector('button')?.click());
        expect(body).toHaveClass('g-root_theme_light');
    } finally {
        await act(async () => root.unmount());
    }
});
