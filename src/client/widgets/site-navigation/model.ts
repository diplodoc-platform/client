import {isWebUrl} from '@/client/shared/web-url';

interface Logo {
    icon?: string;
    text?: string;
    alt?: string;
}

export type SiteLogo = (Logo | {light: Logo; dark: Logo}) & {url?: string; urlTitle?: string};

export interface Link {
    type: 'link';
    icon?: string;
    text: string;
    url: string;
    target?: string;
    urlTitle?: string;
    /** Conditions, if any, have already been handled by the host. */
    when?: string | boolean;
}

const buttonThemes = ['normal', 'monochrome', 'action', 'outlined', 'flat', 'contrast'] as const;

type NavigationButton = Omit<Link, 'type'> & {
    type: 'button';
    theme?: (typeof buttonThemes)[number];
};

export type Item =
    | Link
    | NavigationButton
    | {type: 'dropdown'; text: string; items: readonly Link[]}
    | {type: 'controls'}
    | {type: 'search'};

export interface NavigationFooter {
    withDivider?: boolean;
    view?: 'normal' | 'clear';
    copyright?: string;
    moreButtonTitle?: string;
    logo?: string | SiteLogo;
    logoWrapperClassName?: string;
    menuItems?: readonly {text: string; url?: string; target?: string}[];
}

export interface StandardNavigation {
    logo?: SiteLogo;
    footer?: NavigationFooter;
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

function optionalString(value: unknown) {
    return value === undefined || typeof value === 'string';
}

function isImage(logo: Record<string, unknown>) {
    return (
        (logo.icon !== undefined || Boolean(logo.text) || logo.url !== undefined) &&
        (logo.icon === undefined || isWebUrl(logo.icon)) &&
        optionalString(logo.text) &&
        optionalString(logo.alt)
    );
}

function isLogo(value: unknown) {
    const simple = (logo: unknown) => hasOnly(logo, 'icon', 'text', 'alt') && isImage(logo);
    if (!hasOnly(value, 'icon', 'text', 'alt', 'url', 'urlTitle', 'light', 'dark')) return false;
    if (!optionalString(value.urlTitle)) return false;
    if (value.url !== undefined && !isWebUrl(value.url)) return false;

    if ('light' in value || 'dark' in value) {
        return (
            hasOnly(value, 'url', 'urlTitle', 'light', 'dark') &&
            simple(value.light) &&
            simple(value.dark)
        );
    }

    return isImage(value);
}

function isAction(value: unknown) {
    if (!hasOnly(value, 'type', 'text', 'url', 'target', 'urlTitle', 'when', 'icon', 'theme')) {
        return false;
    }

    const validType =
        (value.type === 'link' && value.theme === undefined) ||
        (value.type === 'button' &&
            (value.theme === undefined || buttonThemes.some((theme) => theme === value.theme)));

    return (
        validType &&
        typeof value.text === 'string' &&
        isWebUrl(value.url) &&
        (value.icon === undefined || isWebUrl(value.icon)) &&
        optionalString(value.target) &&
        optionalString(value.urlTitle) &&
        (optionalString(value.when) || typeof value.when === 'boolean')
    );
}

function isItem(value: unknown) {
    if (isAction(value)) return true;
    if (hasOnly(value, 'type')) return value.type === 'controls' || value.type === 'search';

    return (
        hasOnly(value, 'type', 'text', 'items') &&
        value.type === 'dropdown' &&
        typeof value.text === 'string' &&
        Array.isArray(value.items) &&
        value.items.length > 0 &&
        value.items.every((item) => isAction(item) && item.type === 'link')
    );
}

function isFooterItem(value: unknown) {
    return (
        hasOnly(value, 'text', 'url', 'target') &&
        typeof value.text === 'string' &&
        (value.url === undefined || isWebUrl(value.url)) &&
        optionalString(value.target)
    );
}

function isFooter(value: unknown) {
    if (
        !hasOnly(
            value,
            'view',
            'withDivider',
            'menuItems',
            'logo',
            'logoWrapperClassName',
            'copyright',
            'moreButtonTitle',
        )
    )
        return false;

    const {
        view,
        withDivider,
        menuItems = [],
        logo,
        logoWrapperClassName,
        copyright,
        moreButtonTitle,
    } = value;

    return (
        Array.isArray(menuItems) &&
        menuItems.every(isFooterItem) &&
        Boolean(menuItems.length || copyright || logo) &&
        (view === undefined || view === 'normal' || view === 'clear') &&
        (withDivider === undefined || typeof withDivider === 'boolean') &&
        (logo === undefined || isWebUrl(logo) || isLogo(logo)) &&
        optionalString(logoWrapperClassName) &&
        optionalString(copyright) &&
        optionalString(moreButtonTitle)
    );
}

/** Validate public navigation before passing it to the standard page. */
export function isStandardNavigation(value: unknown): value is StandardNavigation {
    if (!hasOnly(value, 'logo', 'header', 'footer')) return false;
    if (value.logo !== undefined && !isLogo(value.logo)) return false;

    if (value.footer !== undefined && !isFooter(value.footer)) return false;

    const header = value.header;
    if (header === undefined) return Boolean(value.logo || value.footer);
    if (!hasOnly(header, 'leftItems', 'rightItems')) return false;

    const {leftItems = [], rightItems = []} = header;
    if (!Array.isArray(leftItems) || !Array.isArray(rightItems)) return false;

    const items: unknown[] = [...leftItems, ...rightItems];
    if (!value.logo && !value.footer && !items.length) return false;

    const slots = items.filter((item) => hasOnly(item, 'type')).map((item) => item.type);

    return items.every(isItem) && new Set(slots).size === slots.length;
}

export function hasHeaderControls(navigation: StandardNavigation) {
    const {leftItems = [], rightItems = []} = navigation.header ?? {};
    return [...leftItems, ...rightItems].some((item) => item.type === 'controls');
}
