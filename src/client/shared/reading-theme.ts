import {createContext} from 'react';

export type ReadingTheme = 'light' | 'dark' | 'system';

export interface ReadingThemeControl {
    value: ReadingTheme;
    options: readonly ReadingTheme[];
    onChange: (value: ReadingTheme) => void;
}

export const ReadingThemeContext = createContext<ReadingThemeControl | null>(null);
