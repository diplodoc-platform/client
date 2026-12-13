import {createContext, useState} from 'react';

export interface ReadingSettingsValue {
    textSize: 's' | 'm' | 'l';
    wide: boolean;
    showMiniToc: boolean;
}

export function useReadingLayout(wide: boolean) {
    return useState<ReadingSettingsValue>({textSize: 'm', wide, showMiniToc: true});
}

/** Share one reading layout between a standard header and the article beneath it. */
export const HeaderSettingsContext = createContext<ReturnType<typeof useReadingLayout> | null>(
    null,
);
