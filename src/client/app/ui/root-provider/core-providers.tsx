import type {FC, ReactNode} from 'react';

import {useIsSSR} from '@/client/shared/hooks';
import {ReadingThemeContext, type ReadingThemeControl} from '@/client/shared/reading-theme';
import {UIKitProvider, type UIKitProviderProps} from '@/client/shared/uikit';

export interface CoreProvidersProps extends Omit<UIKitProviderProps, 'children'> {
    children: ReactNode;
    readingTheme?: ReadingThemeControl;
}

export const CoreProviders: FC<CoreProvidersProps> = (props) => {
    const {
        children,
        direction = 'ltr',
        lang = 'en',
        mobile = false,
        readingTheme,
        theme = 'light',
        ...providerProps
    } = props;

    const isSSR = useIsSSR();
    // The browser preference is unavailable on the server. Keep the initial hydration theme.
    const resolvedTheme = readingTheme && theme === 'system' && isSSR ? 'light' : theme;

    return (
        <UIKitProvider
            {...providerProps}
            direction={direction}
            lang={lang}
            mobile={mobile}
            theme={resolvedTheme}
        >
            <ReadingThemeContext.Provider value={readingTheme ?? null}>
                {children}
            </ReadingThemeContext.Provider>
        </UIKitProvider>
    );
};
