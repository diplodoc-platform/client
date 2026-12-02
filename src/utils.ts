import type {PageData} from './components/App';
import type {Lang, Theme} from '@diplodoc/components';
import type {AnalyticsConfig, UserAnalyticsConfig} from './types';

import {Analytics, YandexMetrikaAdapter, getPageType} from '@diplodoc/components';

import {
    DEFAULT_USER_SETTINGS,
    LOCAL_STORAGE_SETTING,
    MOBILE_VIEW_WIDTH_BREAKPOINT,
    RTL_LANGS,
    TextDirection,
} from './constants';

export function isBrowser() {
    return typeof document !== 'undefined';
}

export function updateThemeClassName({theme}: {theme: Theme}) {
    if (typeof document === 'undefined') {
        return;
    }

    document.querySelectorAll('.g-root').forEach((el) => {
        el.classList.toggle('g-root_theme_light', theme === 'light');
        el.classList.toggle('g-root_theme_dark', theme === 'dark');
    });
}

export function updateRootClassName(states: {
    mobileView?: boolean;
    wideFormat?: boolean;
    fullScreen?: boolean;
    focusSearch?: boolean;
    landingPage?: boolean;
}) {
    if (!isBrowser()) {
        return;
    }

    document.body.classList.add('g-root');

    const toggle = (name: string, state: unknown) =>
        document.body.classList.toggle(name, Boolean(state));

    Object.keys(states).forEach((state) => {
        switch (state) {
            case 'wideFormat':
                toggle('dc-root_wide-format', states[state]);
                break;
            case 'focusSearch':
                toggle('dc-root_focused-search', states[state]);
                break;
            case 'fullScreen':
                toggle('dc-root_full-screen', states[state]);
                break;
            case 'landingPage':
                toggle('dc-root_document-page', !states[state]);
                toggle('dc-root_landing-page', states[state]);
                break;
            case 'mobileView':
                toggle('mobile', states[state]);
                toggle('desktop', !states[state]);
                break;
        }
    });
}

export function getDirection(lang: `${Lang}` | Lang): TextDirection {
    const isRTL = RTL_LANGS.includes(lang);

    return isRTL ? TextDirection.RTL : TextDirection.LTR;
}

const toBoolean = (str: string | boolean) => {
    if (typeof str === 'boolean') {
        return str;
    }

    return str ? str === 'true' : false;
};

export type Settings = typeof DEFAULT_USER_SETTINGS;

export function getSettings() {
    const theme = getSetting('theme');
    const textSize = getSetting('textSize');
    const showMiniToc = getSetting('showMiniToc');
    const wideFormat = getSetting('wideFormat');
    const fullScreen = getSetting('fullScreen');

    return {
        theme,
        textSize,
        showMiniToc: toBoolean(showMiniToc),
        wideFormat: toBoolean(wideFormat),
        fullScreen: toBoolean(fullScreen),
    };
}

export function getLandingPage(data: PageData) {
    return getPageType(data) === 'PAGE_CONSTRUCTOR';
}

export function getMobileView() {
    if (!isBrowser()) {
        return false;
    }

    return document.body.clientWidth < MOBILE_VIEW_WIDTH_BREAKPOINT;
}

function getSetting<T extends keyof Settings>(name: T): Settings[T] {
    if (!isBrowser()) {
        return DEFAULT_USER_SETTINGS[name];
    }

    try {
        if (name === LOCAL_STORAGE_SETTING.theme) {
            return (localStorage.getItem(name) as Settings[T]) || DEFAULT_USER_SETTINGS[name];
        }

        return (sessionStorage.getItem(name) as Settings[T]) || DEFAULT_USER_SETTINGS[name];
    } catch {
        return DEFAULT_USER_SETTINGS[name];
    }
}

export function setSetting<T>(name: string, value: T) {
    if (!isBrowser()) {
        return;
    }

    try {
        if (name === LOCAL_STORAGE_SETTING.theme) {
            localStorage.setItem(name, String(value));
        } else {
            sessionStorage.setItem(name, String(value));
        }
    } catch {}
}

export function isDetailsTag(el: HTMLElement): el is HTMLDetailsElement {
    return el?.tagName.toLowerCase() === 'details';
}

export function isHeaderTag(el: HTMLElement) {
    return ['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].indexOf(el.tagName) !== -1;
}

/**
 * Scrolls to the element.
 * If the element is a heading - simply scrolls to it, since needed offset is already in css.
 * If the element is of any other type - calculate the offset form the element position in heading and scroll to it.
 * @param {HTMLElement} el
 */

export function scrollToElement(el: HTMLElement, offset = 200) {
    if (isInViewport(el)) {
        return;
    }

    if (isHeaderTag(el)) {
        // Header already includes the offset in css
        // That puts it where we want it when it's scrolled to
        el.scrollIntoView();
    } else {
        const elementPosition = el.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.scrollY - offset;

        window.scrollTo({
            top: offsetPosition,
        });
    }
}

export function getLangPath(lang: string, href: string) {
    let path;

    const isLocal = href.match(/^file:\/\/\/(.*)$/);

    if (isLocal) {
        path = '/' + isLocal[1];
    } else {
        path = href.replace(/^https?:\/\/[^/]+/, '');
    }

    const newPath = path.replace(/\/[a-z]{2}\//, `/${lang}/`);

    if (isLocal) {
        return 'file://' + newPath;
    }

    return newPath;
}

export function getDomainPath(lang: string, tld: string, href: string) {
    const newPath = href.replace(/([a-zA-Z0-9-]+\.[a-zA-Z0-9-]+)(?=[/:?#]|$)/, (match) => {
        const dotPos = match.lastIndexOf('.');

        if (dotPos === -1) {
            return match;
        }

        return match.slice(0, dotPos + 1) + tld;
    });

    return getLangPath(lang, newPath);
}

function isInViewport(el: HTMLElement) {
    const rect = el.getBoundingClientRect();

    return (
        rect.top >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight)
    );
}

function activateTabPanel(panel: HTMLElement): void {
    const registry = globalThis as Record<
        symbol,
        {selectTabById: (id: string) => void} | undefined
    >;
    const controller = registry[Symbol.for('diplodocTabs')];

    if (!controller || typeof controller.selectTabById !== 'function') {
        return;
    }

    const tabId = panel.getAttribute('aria-labelledby');

    if (tabId) {
        controller.selectTabById(tabId);
    }
}

export function scrollToHash() {
    const hash = window.location.hash.substring(1);

    if (!hash) {
        return;
    }

    const element = document.getElementById(hash);

    if (!element) {
        return;
    }

    let node = element?.parentElement;

    while (node) {
        if (isDetailsTag(node)) {
            node.open = true;
        }

        if (node.classList.contains('yfm-tab-panel') && !node.classList.contains('active')) {
            activateTabPanel(node);
        }

        node = node.parentElement;
    }

    element.focus();

    setTimeout(() => {
        scrollToElement(element);
    }, 10);
}

function normalizeAnalyticsConfig(rawConfig?: UserAnalyticsConfig): AnalyticsConfig {
    const config: AnalyticsConfig = {
        metrika: [],
    };

    if (!rawConfig || typeof rawConfig !== 'object') {
        return config;
    }

    if ('gtm' in rawConfig && rawConfig.gtm && typeof rawConfig.gtm === 'object') {
        if (typeof rawConfig.gtm.id === 'string') {
            config.gtm = {
                id: rawConfig.gtm.id,
                mode: rawConfig.gtm.mode === 'notification' ? 'notification' : 'base',
            };
        }
    }

    if ('metrika' in rawConfig && Array.isArray(rawConfig.metrika)) {
        for (const metrika of rawConfig.metrika) {
            if (!metrika || typeof metrika !== 'object' || !metrika.id) {
                continue;
            }

            config.metrika.push({
                id: metrika.id,
                params: metrika.params || {},
            });
        }
    }

    return config;
}

export function createAnalyticsProps(config?: UserAnalyticsConfig) {
    const analyticsConfig = normalizeAnalyticsConfig(config);
    const adapters = analyticsConfig.metrika.map((config) => {
        return new YandexMetrikaAdapter(config);
    });
    const analyticsService = new Analytics({adapters});

    return {
        analyticsConfig,
        analyticsService,
    };
}
