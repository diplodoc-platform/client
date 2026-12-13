interface Logo {
    icon: string;
    text?: string;
    alt?: string;
}

export type SiteLogo = (Logo | {light: Logo; dark: Logo}) & {url?: string};

export interface Link {
    type: 'link';
    text: string;
    url: string;
    target?: string;
}

export type Item =
    | Link
    | {type: 'dropdown'; text: string; items: readonly Link[]}
    | {type: 'controls'};

export interface StandardNavigation {
    logo?: SiteLogo;
    header?: {
        leftItems?: readonly Item[];
        rightItems?: readonly Item[];
    };
}

function hasOnly(value: unknown, ...keys: string[]): value is Record<string, unknown> {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.keys(value).every((key) => keys.includes(key))
    );
}

function isUrl(value: unknown) {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
        const {protocol} = new URL(value, 'https://docs.invalid/');
        return protocol === 'https:' || protocol === 'http:';
    } catch {
        return false;
    }
}

function isImage(logo: Record<string, unknown>) {
    return (
        isUrl(logo.icon) &&
        (logo.text === undefined || typeof logo.text === 'string') &&
        (logo.alt === undefined || typeof logo.alt === 'string')
    );
}

function isLogo(value: unknown) {
    const simple = (logo: unknown) => hasOnly(logo, 'icon', 'text', 'alt') && isImage(logo);
    if (!hasOnly(value, 'icon', 'text', 'alt', 'url', 'light', 'dark')) return false;
    if (value.url !== undefined && !isUrl(value.url)) return false;

    if ('light' in value || 'dark' in value) {
        return hasOnly(value, 'url', 'light', 'dark') && simple(value.light) && simple(value.dark);
    }

    return isImage(value);
}

function isLink(value: unknown) {
    return (
        hasOnly(value, 'type', 'text', 'url', 'target') &&
        value.type === 'link' &&
        typeof value.text === 'string' &&
        isUrl(value.url) &&
        (value.target === undefined || typeof value.target === 'string')
    );
}

function isItem(value: unknown) {
    if (isLink(value)) return true;
    if (hasOnly(value, 'type') && value.type === 'controls') return true;

    return (
        hasOnly(value, 'type', 'text', 'items') &&
        value.type === 'dropdown' &&
        typeof value.text === 'string' &&
        Array.isArray(value.items) &&
        value.items.length > 0 &&
        value.items.every(isLink)
    );
}

/** Let hosts retain their existing renderer for navigation features the SDK cannot display. */
export function isStandardNavigation(value: unknown): value is StandardNavigation {
    if (!hasOnly(value, 'logo', 'header')) return false;
    if (value.logo !== undefined && !isLogo(value.logo)) return false;

    const header = value.header;
    if (header === undefined) return Boolean(value.logo);
    if (!hasOnly(header, 'leftItems', 'rightItems')) return false;

    const {leftItems = [], rightItems = []} = header;
    if (!Array.isArray(leftItems) || !Array.isArray(rightItems)) return false;

    const items: unknown[] = [...leftItems, ...rightItems];
    if (!value.logo && !items.length) return false;

    return items.every(isItem) && items.filter((item) => hasOnly(item, 'type')).length <= 1;
}

export function hasHeaderControls(navigation: StandardNavigation) {
    const {leftItems = [], rightItems = []} = navigation.header ?? {};
    return [...leftItems, ...rightItems].some((item) => item.type === 'controls');
}
