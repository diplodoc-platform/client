import {useEffect, useState} from 'react';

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
    lang?: 'ru' | 'en';
    direction?: 'ltr' | 'rtl';
}

export function createStandardRootProvider(options: StandardRootOptions) {
    const {lang, direction, initial, available, restore, save} = options;

    return function StandardRootProvider({CoreProvider, children}: RootProviderProps) {
        const [theme, setTheme] = useState(initial);

        useEffect(() => {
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
                lang={lang}
                direction={direction}
                theme={theme}
                readingTheme={{value: theme, options: available, onChange}}
            >
                {children}
            </CoreProvider>
        );
    };
}
