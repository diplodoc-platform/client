import type {ReadingTheme} from '../client/ui';
import {applyStaticEmbed} from './embed';

type StaticTheme = Extract<ReadingTheme, 'light' | 'dark'>;
type StorageArea = 'localStorage' | 'sessionStorage';

const PREFERENCE = 'diplodoc:reading-theme';
const LEGACY_THEME = 'theme';
// The legacy CLI writes only sessionStorage.theme. Remember what this host last mirrored
// so an old tab cannot overwrite a newer choice from another tab just by reloading.
const LAST_MIRRORED = 'diplodoc:mirrored-reading-theme';

function isStaticTheme(value: unknown): value is StaticTheme {
    return value === 'light' || value === 'dark';
}

function getStorage(area: StorageArea): Storage {
    return area === 'localStorage' ? window.localStorage : window.sessionStorage;
}

function read(area: StorageArea, key: string): StaticTheme | undefined {
    try {
        const value = getStorage(area).getItem(key);
        return isStaticTheme(value) ? value : undefined;
    } catch {
        return undefined;
    }
}

function write(area: StorageArea, key: string, value: string) {
    try {
        getStorage(area).setItem(key, value);
        return true;
    } catch {
        // Static sites may run with either storage area disabled.
        return false;
    }
}

function saveTheme(value: ReadingTheme) {
    if (!isStaticTheme(value)) {
        return;
    }

    const persisted = write('localStorage', PREFERENCE, value);
    if (write('sessionStorage', LEGACY_THEME, value)) {
        write('sessionStorage', LAST_MIRRORED, persisted ? value : '');
    }
}

function restoreTheme(mirror = true): StaticTheme {
    const saved = read('localStorage', PREFERENCE);
    const legacy = read('sessionStorage', LEGACY_THEME);
    const mirrored = read('sessionStorage', LAST_MIRRORED);

    if (legacy && legacy !== mirrored) {
        if (mirror && (saved === legacy || write('localStorage', PREFERENCE, legacy))) {
            write('sessionStorage', LAST_MIRRORED, legacy);
        }
        return legacy;
    }

    if (mirror && saved && saved !== legacy && write('sessionStorage', LEGACY_THEME, saved)) {
        write('sessionStorage', LAST_MIRRORED, saved);
    }

    return saved ?? legacy ?? 'light';
}

/** Run from a blocking external head entry, before the parser creates the body. */
export function applyStaticReadingTheme() {
    if (typeof document === 'undefined') return;

    applyStaticEmbed(window);
    const root = document.documentElement;
    if (root.dataset.clientRenderer !== 'new-cli' || restoreTheme(false) !== 'dark') return;

    function apply() {
        const body = document.body;
        if (!body) return false;
        body.classList.replace('g-root_theme_light', 'g-root_theme_dark');
        return true;
    }

    if (apply()) return;
    const observer = new MutationObserver(() => {
        if (apply()) observer.disconnect();
    });
    observer.observe(root, {childList: true});
}

/** Static publications share the reader's preference with pages rendered by the legacy client. */
export const staticReadingTheme = {
    initial: 'light',
    available: ['light', 'dark'],
    restore: () => restoreTheme(),
    save: saveTheme,
} as const;
