import {isWebUrl} from '@/client/shared/web-url';

interface LogoLink {
    type?: 'link';
    url?: string;
    urlTitle?: string;
}

interface Logo extends LogoLink {
    icon?: string;
    text?: string;
    alt?: string;
}

export type SiteLogo = Logo | (LogoLink & {light: Logo; dark?: Logo});

type Destination = {url: string; href?: never} | {href: string; url?: never};

type Action = Destination &
    ConditionalItem & {
        icon?: string;
        text: string;
        target?: string;
        urlTitle?: string;
    };

const buttonThemes = ['normal', 'monochrome', 'action', 'outlined', 'flat', 'contrast'] as const;

export type Link = Action & {type: 'link'};
export type MenuLink = Action & {type?: 'link'};

type NavigationButton = Action & {
    type: 'button';
    size?: 'l';
    theme?: (typeof buttonThemes)[number];
};

interface Section {
    type: 'section';
    title?: string;
    items: readonly MenuLink[];
}

export interface Column {
    type: 'column';
    items: readonly (Section | Link | NavigationButton)[];
}

interface ConditionalItem {
    /** Conditions, if any, have already been handled by the host. */
    when?: string | boolean;
}

export type Item =
    | Link
    | NavigationButton
    | (ConditionalItem & {type: 'label'; text: string; theme?: 'utility'})
    | (ConditionalItem & {type: 'dropdown'; text: string; items: readonly (MenuLink | Column)[]})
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

function isLogoLink(value: Record<string, unknown>) {
    return (
        (value.type === undefined || value.type === 'link') &&
        (value.url === undefined || isWebUrl(value.url)) &&
        optionalString(value.urlTitle)
    );
}

function isImage(value: unknown) {
    return (
        hasOnly(value, 'icon', 'text', 'alt', 'url', 'urlTitle', 'type') &&
        isLogoLink(value) &&
        (value.icon !== undefined || Boolean(value.text) || value.url !== undefined) &&
        (value.icon === undefined || isWebUrl(value.icon)) &&
        optionalString(value.text) &&
        optionalString(value.alt) &&
        (value.urlTitle === undefined || value.url !== undefined)
    );
}

function isLogo(value: unknown) {
    return (
        isImage(value) ||
        (hasOnly(value, 'type', 'url', 'urlTitle', 'light', 'dark') &&
            isLogoLink(value) &&
            isImage(value.light) &&
            (value.dark === undefined || isImage(value.dark)))
    );
}

function isCondition(value: unknown) {
    return optionalString(value) || typeof value === 'boolean';
}

function isActionType(value: Record<string, unknown>, nested: boolean) {
    return (
        ((value.type === 'link' || (nested && value.type === undefined)) &&
            value.theme === undefined &&
            value.size === undefined) ||
        (!nested &&
            value.type === 'button' &&
            (value.size === undefined || value.size === 'l') &&
            (value.theme === undefined || buttonThemes.some((theme) => theme === value.theme)))
    );
}

function isAction(value: unknown, nested = false) {
    if (
        !hasOnly(
            value,
            'type',
            'text',
            'url',
            'href',
            'target',
            'urlTitle',
            'when',
            'icon',
            'theme',
            'size',
        )
    ) {
        return false;
    }

    return (
        isActionType(value, nested) &&
        typeof value.text === 'string' &&
        (value.url === undefined || value.href === undefined) &&
        isWebUrl(value.url ?? value.href) &&
        (value.icon === undefined || isWebUrl(value.icon)) &&
        optionalString(value.target) &&
        optionalString(value.urlTitle) &&
        isCondition(value.when)
    );
}

function hasItems(items: unknown, validate: (item: unknown) => boolean) {
    return Array.isArray(items) && items.length > 0 && items.every(validate);
}

function isSection(value: unknown) {
    return (
        hasOnly(value, 'type', 'title', 'items') &&
        value.type === 'section' &&
        optionalString(value.title) &&
        hasItems(value.items, (link) => isAction(link, true))
    );
}

function isMenuItem(value: unknown) {
    return (
        isAction(value, true) ||
        (hasOnly(value, 'type', 'items') &&
            value.type === 'column' &&
            hasItems(value.items, (item) => isSection(item) || isAction(item)))
    );
}

function isItem(value: unknown) {
    if (isAction(value)) return true;
    if (hasOnly(value, 'type')) return value.type === 'controls' || value.type === 'search';

    if (hasOnly(value, 'type', 'text', 'theme', 'when') && value.type === 'label') {
        return (
            typeof value.text === 'string' &&
            isCondition(value.when) &&
            (value.theme === undefined || value.theme === 'utility')
        );
    }

    return (
        hasOnly(value, 'type', 'text', 'items', 'when') &&
        isCondition(value.when) &&
        value.type === 'dropdown' &&
        typeof value.text === 'string' &&
        hasItems(value.items, isMenuItem)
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
