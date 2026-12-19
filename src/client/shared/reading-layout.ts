import {
    type Dispatch,
    type SetStateAction,
    createContext,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';

export interface ReadingSettingsValue {
    textSize: 's' | 'm' | 'l';
    wide: boolean;
    showMiniToc: boolean;
}

type Layout = [ReadingSettingsValue, Dispatch<SetStateAction<ReadingSettingsValue>>];

/** Share one reading layout between a standard header and the article beneath it. */
export const HeaderSettingsContext = createContext<Layout | null>(null);
/** Keep the controls in the article when there is no settings slot in the header. */
export const ArticleSettingsContext = createContext<Layout | null>(null);

export function useReadingLayout(wide: boolean): Layout {
    const article = useContext(ArticleSettingsContext);
    const local = useState<ReadingSettingsValue>({textSize: 'm', wide, showMiniToc: true});
    return article ?? local;
}

type Preferences = ReadingSettingsValue & {fullScreen: boolean};

type Key = 'textSize' | 'wideFormat' | 'showMiniToc' | 'fullScreen';

function read(key: Key) {
    try {
        return window.sessionStorage.getItem(key);
    } catch {
        return null;
    }
}

function restore(): Preferences {
    const size = read('textSize');
    return {
        textSize: size === 's' || size === 'l' ? size : 'm',
        wide: read('wideFormat') !== 'false',
        showMiniToc: read('showMiniToc') !== 'false',
        fullScreen: read('fullScreen') === 'true',
    };
}

function save(key: Key, previous: string | boolean, next: string | boolean) {
    if (previous === next) return;
    try {
        window.sessionStorage.setItem(key, String(next));
    } catch {
        // Keep the controls usable when storage is disabled or full.
    }
}

export function useReadingMode([layout, change]: Layout) {
    const [fullScreen, onChangeFullScreen] = useState(false);
    const [staticPage, setStaticPage] = useState(false);
    const previous = useRef<Preferences | null>(null);

    useEffect(() => {
        // Only the static publisher opts in. A Viewer owns its settings and storage.
        const {clientRenderer, pdfPage} = document.documentElement.dataset;
        if (clientRenderer !== 'new-cli' || pdfPage === 'true') return;

        const saved = restore();
        previous.current = saved;
        const {fullScreen: mode, ...settings} = saved;
        change(settings);
        onChangeFullScreen(mode);
        setStaticPage(true);
    }, [change]);

    useEffect(() => {
        if (!staticPage || !previous.current) return;
        const last = previous.current;
        save('textSize', last.textSize, layout.textSize);
        save('wideFormat', last.wide, layout.wide);
        save('showMiniToc', last.showMiniToc, layout.showMiniToc);
        save('fullScreen', last.fullScreen, fullScreen);
        previous.current = {...layout, fullScreen};
    }, [staticPage, layout, fullScreen]);

    return {staticPage, fullScreen, onChangeFullScreen};
}
