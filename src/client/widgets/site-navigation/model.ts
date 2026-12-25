import {isWebUrl} from '@/client/shared/web-url';

type Icon = string | {src: string; alt?: string};
type LogoIcon = Icon | {desktop: string; mobile?: string; alt?: string};

interface Logo<T> {
    type?: 'link';
    url?: string;
    urlTitle?: string;
    icon?: T;
    iconSize?: number;
    text?: string;
    alt?: string;
}

export type SiteLogo<T = LogoIcon> = Logo<T> | (Logo<T> & {light: Logo<T>; dark?: Logo<T>});

type Destination = {url: string; href?: never} | {href: string; url?: never};

interface ConditionalItem {
    /** Conditions, if any, have already been handled by the host. */
    when?: string | boolean;
}

export interface WithIcon {
    icon?: Icon;
    iconSize?: number;
}

type Action = Destination &
    ConditionalItem & {
        text: string;
        target?: string;
        urlTitle?: string;
    };

export type MenuLink = Action & WithIcon & {type?: 'link'; arrow?: boolean};
export type Link = MenuLink & {type: 'link'};

export const buttonViews = {
    normal: 'normal',
    action: 'action',
    raised: 'raised',
    contrast: 'contrast',
    'contrast-inverted': 'contrast-inverted',
    'contrast-light': 'contrast-light',
    'contrast-dark': 'contrast-dark',
    outlined: 'outlined',
    'outlined-info': 'outlined-info',
    'outlined-success': 'outlined-success',
    'outlined-warning': 'outlined-warning',
    'outlined-danger': 'outlined-danger',
    'outlined-utility': 'outlined-utility',
    'outlined-action': 'outlined-action',
    flat: 'flat',
    'flat-secondary': 'flat-secondary',
    'flat-info': 'flat-info',
    'flat-success': 'flat-success',
    'flat-warning': 'flat-warning',
    'flat-danger': 'flat-danger',
    'flat-utility': 'flat-utility',
    'flat-action': 'flat-action',
    monochrome: 'contrast',
    github: 'normal',
    scale: 'action',
    'normal-contrast': 'contrast-light',
    'outlined-contrast': 'outlined',
    'flat-contrast': 'flat',
} as const;

export const buttonSizes = {xs: 's', s: 'm', m: 'l', l: 'l', xl: 'xl'} as const;

type NavigationButton = Action & {
    type: 'button';
    icon?: string;
    img?: string | {url: string; alt?: string; iconSize?: number; position?: 'left' | 'right'};
    size?: keyof typeof buttonSizes;
    width?: 'auto' | 'max';
    theme?: keyof typeof buttonViews;
};

export const githubIcons = {
    heart: 'octicon-heart',
    eye: 'octicon-eye',
    star: 'octicon-star',
    fork: 'octicon-repo-forked',
    issue: 'octicon-issue-opened',
    comment: 'octicon-comment-discussion',
    download: 'octicon-download',
    package: 'octicon-package',
    template: 'octicon-repo-template',
    play: 'octicon-play',
} as const;

type GithubButton = ConditionalItem & {
    type: 'github-button';
    url: string;
    text: string;
    urlTitle?: string;
    label?: string;
    icon?: keyof typeof githubIcons;
    size?: 'large';
};

type Social = ConditionalItem &
    WithIcon & {
        type: 'social';
        icon: Icon;
        url: string;
        urlTitle?: string;
    };

export type MenuAction = MenuLink | NavigationButton | GithubButton | Social;

interface Section {
    type: 'section';
    title?: string;
    items: readonly MenuAction[];
}

export interface Column {
    type: 'column';
    items: readonly (Section | MenuAction)[];
}

const labelThemes = ['normal', 'info', 'danger', 'warning', 'success', 'utility', 'clear'] as const;
const labelSizes = ['2xs', 'xs', 's', 'm'] as const;
const placements = ['top-start', 'top-end', 'bottom-start', 'bottom-end'] as const;

type NavigationLabel = ConditionalItem & {
    type: 'label';
    text: string;
    theme?: (typeof labelThemes)[number];
    size?: (typeof labelSizes)[number];
};

type Dropdown = ConditionalItem &
    WithIcon & {
        type: 'dropdown';
        text: string;
        placement?: (typeof placements)[number];
        items: readonly (MenuAction | Column)[];
    };

export type VisibleItem = MenuAction | NavigationLabel | Dropdown;
export type Item = VisibleItem | (ConditionalItem & {type: 'controls' | 'search'});

export interface NavigationFooter {
    withDivider?: boolean;
    view?: 'normal' | 'clear';
    copyright?: string;
    moreButtonTitle?: string;
    logo?: string | SiteLogo<string>;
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

const logoKeys = ['icon', 'iconSize', 'text', 'alt', 'url', 'urlTitle', 'type'];

function isLogoIcon(value: unknown) {
    return (
        isIcon(value) ||
        (hasOnly(value, 'desktop', 'mobile', 'alt') &&
            isWebUrl(value.desktop) &&
            (value.mobile === undefined || isWebUrl(value.mobile)) &&
            optionalString(value.alt))
    );
}

function isLogo(value: unknown, checkIcon: (icon: unknown) => boolean = isLogoIcon) {
    function validFields(data: Record<string, unknown>) {
        return (
            (data.type === undefined || data.type === 'link') &&
            (data.url === undefined || isWebUrl(data.url)) &&
            (data.icon === undefined || checkIcon(data.icon)) &&
            optionalString(data.urlTitle) &&
            optionalSize(data.iconSize) &&
            optionalString(data.text) &&
            optionalString(data.alt)
        );
    }

    function isImage(image: unknown) {
        return (
            hasOnly(image, ...logoKeys) &&
            validFields(image) &&
            (image.icon !== undefined || Boolean(image.text) || image.url !== undefined) &&
            (image.urlTitle === undefined || image.url !== undefined)
        );
    }

    return (
        isImage(value) ||
        (hasOnly(value, ...logoKeys, 'light', 'dark') &&
            validFields(value) &&
            isImage(value.light) &&
            (value.dark === undefined || isImage(value.dark)))
    );
}

function isCondition(value: unknown) {
    return optionalString(value) || typeof value === 'boolean';
}

function optionalSize(value: unknown) {
    return (
        value === undefined || (typeof value === 'number' && Number.isFinite(value) && value > 0)
    );
}

function isIcon(value: unknown) {
    return (
        isWebUrl(value) ||
        (hasOnly(value, 'src', 'alt') && isWebUrl(value.src) && optionalString(value.alt))
    );
}

function hasValidIcon({icon, iconSize}: Record<string, unknown>) {
    return (icon === undefined || isIcon(icon)) && optionalSize(iconSize);
}

function isButtonImage(value: unknown) {
    return (
        isWebUrl(value) ||
        (hasOnly(value, 'url', 'alt', 'position', 'iconSize') &&
            isWebUrl(value.url) &&
            optionalString(value.alt) &&
            optionalSize(value.iconSize) &&
            optionalChoice(value.position, ['left', 'right']))
    );
}

function optionalChoice(value: unknown, choices: readonly string[]) {
    return value === undefined || (typeof value === 'string' && choices.includes(value));
}

const actionKeys = ['type', 'url', 'urlTitle', 'when', 'icon'];
const linkKeys = [...actionKeys, 'text', 'href', 'target'];

function isSocialOrGithub(value: unknown) {
    if (hasOnly(value, ...actionKeys, 'iconSize') && value.type === 'social') {
        return (
            isWebUrl(value.url) &&
            isIcon(value.icon) &&
            optionalSize(value.iconSize) &&
            optionalString(value.urlTitle) &&
            isCondition(value.when)
        );
    }

    return (
        hasOnly(value, ...actionKeys, 'text', 'label', 'size') &&
        value.type === 'github-button' &&
        isWebUrl(value.url) &&
        typeof value.text === 'string' &&
        Boolean(value.text.trim()) &&
        optionalString(value.label) &&
        optionalString(value.urlTitle) &&
        isCondition(value.when) &&
        optionalChoice(value.icon, Object.keys(githubIcons)) &&
        optionalChoice(value.size, ['large'])
    );
}

function isAction(value: unknown) {
    if (isSocialOrGithub(value)) return true;

    if (hasOnly(value, ...linkKeys, 'theme', 'size', 'img', 'width') && value.type === 'button') {
        return (
            isDestination(value) &&
            (value.icon === undefined || (value.img === undefined && isWebUrl(value.icon))) &&
            (value.img === undefined || isButtonImage(value.img)) &&
            optionalChoice(value.width, ['auto', 'max']) &&
            optionalChoice(value.size, Object.keys(buttonSizes)) &&
            optionalChoice(value.theme, Object.keys(buttonViews))
        );
    }

    return (
        hasOnly(value, ...linkKeys, 'arrow', 'iconSize') &&
        (value.type === 'link' || value.type === undefined) &&
        isDestination(value) &&
        hasValidIcon(value) &&
        (value.arrow === undefined || typeof value.arrow === 'boolean')
    );
}

function isDestination(value: Record<string, unknown>) {
    return (
        typeof value.text === 'string' &&
        (value.url === undefined || value.href === undefined) &&
        isWebUrl(value.url ?? value.href) &&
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
        hasItems(value.items, isAction)
    );
}

function isMenuItem(value: unknown) {
    return (
        isAction(value) ||
        (hasOnly(value, 'type', 'items') &&
            value.type === 'column' &&
            hasItems(value.items, (item) => isSection(item) || isAction(item)))
    );
}

function isSlot(value: unknown): value is Record<string, unknown> {
    return hasOnly(value, 'type', 'when') && (value.type === 'controls' || value.type === 'search');
}

function isItem(value: unknown) {
    if (isAction(value)) return true;
    if (isSlot(value)) return isCondition(value.when);

    if (hasOnly(value, 'type', 'text', 'theme', 'size', 'when') && value.type === 'label') {
        return (
            typeof value.text === 'string' &&
            isCondition(value.when) &&
            optionalChoice(value.theme, labelThemes) &&
            optionalChoice(value.size, labelSizes)
        );
    }

    return (
        hasOnly(value, 'type', 'text', 'items', 'when', 'icon', 'iconSize', 'placement') &&
        hasValidIcon(value) &&
        optionalChoice(value.placement, placements) &&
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
        (logo === undefined || isWebUrl(logo) || isLogo(logo, isWebUrl)) &&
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

    const slots = items.filter(isSlot).map((item) => item.type);

    return items.every(isItem) && new Set(slots).size === slots.length;
}

export function hasHeaderControls(navigation: StandardNavigation) {
    const {leftItems = [], rightItems = []} = navigation.header ?? {};
    return [...leftItems, ...rightItems].some((item) => item.type === 'controls');
}
