import {createContext, useEffect, useState} from 'react';

export type ReadingTheme = 'light' | 'dark' | 'system';

export interface ReadingThemeControl {
    value: ReadingTheme;
    options: readonly ReadingTheme[];
    onChange: (value: ReadingTheme) => void;
}

export const ReadingThemeContext = createContext<ReadingThemeControl | null>(null);

/** Match the prepainted body only. Logos, controls and content must hydrate in the SSR theme. */
export function useReadingBodyTheme<T extends string>(theme: T): T | 'dark' {
    const [earlyDark, setEarlyDark] = useState(
        () =>
            typeof document !== 'undefined' &&
            document.documentElement?.dataset.clientRenderer === 'new-cli' &&
            document.body?.classList.contains('g-root_theme_dark'),
    );

    useEffect(() => {
        if (earlyDark) setEarlyDark(false);
    }, [earlyDark]);

    return earlyDark ? 'dark' : theme;
}
