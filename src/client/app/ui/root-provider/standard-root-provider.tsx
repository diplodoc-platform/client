import {useState} from 'react';
import {useLayoutEffect} from '@gravity-ui/uikit';

import {getDirection, getLocale} from '@/client/shared/locale';
import type {ReadingTheme} from '@/client/shared/reading-theme';

import type {RootProviderProps} from './root-provider';

export interface StandardThemeOptions {
    initial: ReadingTheme;
    available: readonly ReadingTheme[];
    /** Read a browser preference only after hydration. */
    restore?: () => ReadingTheme | undefined;
    save?: (value: ReadingTheme) => void;
}

interface StandardRootOptions extends StandardThemeOptions {
    lang?: string;
    direction?: 'ltr' | 'rtl';
}

export function createStandardRootProvider(options: StandardRootOptions) {
    const {
        lang = 'en',
        direction = getDirection(lang),
        initial,
        available,
        restore,
        save,
    } = options;

    return function StandardRootProvider({CoreProvider, children}: RootProviderProps) {
        const [theme, setTheme] = useState(initial);

        // Commit the restored theme before UIKit can paint the SSR default over it.
        useLayoutEffect(() => {
            const saved = restore?.();
            if (saved && available.includes(saved)) {
                setTheme(saved);
            }
        }, []);

        function onChange(value: ReadingTheme) {
            if (!available.includes(value)) {
                return;
            }

            setTheme(value);
            save?.(value);
        }

        return (
            <CoreProvider
                lang={getLocale(lang).localeCode}
                direction={direction}
                theme={theme}
                readingTheme={{value: theme, options: available, onChange}}
            >
                {children}
            </CoreProvider>
        );
    };
}
