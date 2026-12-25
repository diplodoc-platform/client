import {type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState} from 'react';

import ArrowDownToLine from '@gravity-ui/icons/ArrowDownToLine';
import ArrowUpRight from '@gravity-ui/icons/ArrowUpRight';
import Bars from '@gravity-ui/icons/Bars';
import Box from '@gravity-ui/icons/Box';
import ChevronDown from '@gravity-ui/icons/ChevronDown';
import CircleExclamation from '@gravity-ui/icons/CircleExclamation';
import CodeFork from '@gravity-ui/icons/CodeFork';
import Comments from '@gravity-ui/icons/Comments';
import Eye from '@gravity-ui/icons/Eye';
import Heart from '@gravity-ui/icons/Heart';
import LayoutCells from '@gravity-ui/icons/LayoutCells';
import LogoGithub from '@gravity-ui/icons/LogoGithub';
import Magnifier from '@gravity-ui/icons/Magnifier';
import Play from '@gravity-ui/icons/Play';
import Star from '@gravity-ui/icons/Star';
import Xmark from '@gravity-ui/icons/Xmark';
import {Button, Label} from '@gravity-ui/uikit';

import type {DocumentMenu} from '@/client/shared/document-menu';
import {useComponents} from '@/client/shared/hooks/use-components';
import {getLocale} from '@/client/shared/locale';
import {useNavigationAnalytics} from '@/client/shared/navigation-analytics';
import {useLang, useThemeValue} from '@/client/shared/uikit';

import {HeaderSettings} from './header-settings';
import {
    type Column,
    type Item,
    type MenuAction,
    type NavigationFooter,
    type SiteLogo,
    type StandardNavigation,
    type VisibleItem,
    type WithIcon,
    buttonSizes,
    buttonViews,
    githubIcons,
    hasHeaderControls,
} from './model';
import grouped from './grouped-menu.module.css';
import styles from './site-navigation.module.css';

function LogoImage({image, home}: {readonly image: SiteLogo; readonly home: string}) {
    const icon = typeof image.icon === 'string' ? {src: image.icon} : image.icon;
    if (!icon) return null;

    const fallback = (
        <img
            src={'desktop' in icon ? icon.desktop : icon.src}
            width={image.iconSize}
            height={image.iconSize}
            alt={image.alt ?? icon.alt ?? (image.text ? '' : home)}
        />
    );
    if (!('desktop' in icon) || !icon.mobile) return fallback;

    // Keep a single URL in srcset and use the Page Constructor mobile breakpoint.
    const mobile = icon.mobile.replace(/[\s,]/gu, encodeURIComponent);
    return (
        <picture>
            <source media="(max-width: 577px)" srcSet={mobile} />
            {fallback}
        </picture>
    );
}

function Logo({logo, onClick}: Readonly<{logo: SiteLogo; onClick?: () => void}>) {
    const theme = useThemeValue();
    const dark = theme === 'dark' || theme === 'dark-hc';
    const image =
        'light' in logo ? {...logo, ...(dark && logo.dark ? logo.dark : logo.light)} : logo;
    const {lang} = useLang();
    const home = lang === 'ru' ? 'Главная' : 'Home';
    const label = image.text ?? (image.icon ? null : (image.alt ?? home));

    return (
        <a
            data-site-logo=""
            className={styles.logo}
            href={image.url ?? '/'}
            title={image.urlTitle}
            onClick={onClick}
        >
            <LogoImage image={image} home={home} />
            {label && <span>{label}</span>}
        </a>
    );
}

function MenuIcon({icon, iconSize}: Readonly<WithIcon>) {
    if (!icon) return null;
    const {src, alt} = typeof icon === 'string' ? {src: icon} : icon;
    return (
        <img
            className={styles.icon}
            src={src}
            alt={alt ?? ''}
            style={{width: iconSize, height: iconSize}}
        />
    );
}

const githubGlyphs = {
    heart: Heart,
    eye: Eye,
    star: Star,
    fork: CodeFork,
    issue: CircleExclamation,
    comment: Comments,
    download: ArrowDownToLine,
    package: Box,
    template: LayoutCells,
    play: Play,
};

// Keep a native link without loading a third-party widget or fetching repository statistics.
function GithubButton({item}: {readonly item: Extract<MenuAction, {type: 'github-button'}>}) {
    const track = useNavigationAnalytics();
    const Icon = item.icon ? githubGlyphs[item.icon] : LogoGithub;
    return (
        <Button
            href={item.url}
            onClick={() => track('button-click', item.url)}
            title={item.urlTitle}
            aria-label={item.label || 'Stars on GitHub'}
            size={item.size === 'large' ? 'm' : 's'}
            data-size={item.size}
            data-icon={item.icon && githubIcons[item.icon]}
            data-show-count="true"
        >
            <Icon aria-hidden className={styles.icon} />
            {item.text}
        </Button>
    );
}

function ButtonIcon({item}: {readonly item: Extract<MenuAction, {type: 'button'}>}) {
    if (item.theme === 'github') return <LogoGithub aria-hidden className={styles.icon} />;
    if (typeof item.img === 'object') {
        const {url, alt, iconSize} = item.img;
        return <MenuIcon icon={{src: url, alt}} iconSize={iconSize} />;
    }
    return <MenuIcon icon={item.img ?? item.icon} />;
}

function HeaderLink({item}: {readonly item: MenuAction}) {
    const track = useNavigationAnalytics();
    if (item.type === 'github-button') return <GithubButton item={item} />;
    if (item.type === 'social') {
        const alt = typeof item.icon === 'string' ? undefined : item.icon.alt;
        return (
            <a
                href={item.url}
                onClick={() => track('link-click', item.url)}
                title={item.urlTitle ?? alt}
                aria-label={alt || item.urlTitle || item.url}
                target="_blank"
                rel="noopener noreferrer"
            >
                <MenuIcon {...item} />
            </a>
        );
    }

    const href = item.url ?? item.href;
    const props = {
        href,
        onClick: () => track(item.type === 'button' ? 'button-click' : 'link-click', href),
        target: item.target,
        title: item.urlTitle,
        rel: item.target === '_blank' ? 'noopener noreferrer' : undefined,
    };

    if (item.type === 'button') {
        const right = typeof item.img === 'object' && item.img.position === 'right';
        const icon = <ButtonIcon item={item} />;
        return (
            <Button
                {...props}
                size={buttonSizes[item.size ?? 'l']}
                width={item.width}
                view={buttonViews[item.theme ?? 'normal']}
            >
                {!right && icon}
                {item.text}
                {right && icon}
            </Button>
        );
    }

    return (
        <a {...props}>
            <MenuIcon {...item} />
            {item.text}
            {item.arrow && (
                <ArrowUpRight className={styles.arrow} aria-hidden width={10} height={10} />
            )}
        </a>
    );
}

function MenuColumn({column}: {readonly column: Column}) {
    return (
        <div className={grouped.column}>
            {column.items.map((item, index) => {
                if (item.type !== 'section') {
                    return <HeaderLink key={index} item={item} />;
                }

                return (
                    <div key={index} className={grouped.section}>
                        {item.title && <strong>{item.title}</strong>}
                        {item.items.map((link, i) => (
                            <HeaderLink key={i} item={link} />
                        ))}
                    </div>
                );
            })}
        </div>
    );
}

function isMenuItem(item: Item): item is VisibleItem {
    return item.type !== 'controls' && item.type !== 'search';
}

function MenuItem({item}: {readonly item: VisibleItem}) {
    if (item.type === 'label')
        return (
            <Label theme={item.theme} size={item.size ?? 's'}>
                {item.text}
            </Label>
        );
    if (item.type !== 'dropdown') return <HeaderLink item={item} />;

    const popup = item.items.some((child) => child.type === 'column')
        ? `${styles.popup} ${grouped.columns}`
        : styles.popup;

    return (
        <details className={styles.dropdown} data-placement={item.placement}>
            <summary>
                <MenuIcon {...item} />
                {item.text}
                <ChevronDown aria-hidden />
            </summary>
            <div className={popup}>
                {item.items.map((child, index) =>
                    child.type === 'column' ? (
                        <MenuColumn key={index} column={child} />
                    ) : (
                        <HeaderLink key={index} item={child} />
                    ),
                )}
            </div>
        </details>
    );
}

interface NavigationProps {
    navigation: StandardNavigation;
    search?: ReactNode;
    headerControls?: ReactNode;
    projectActions?: ReactNode;
    languageControl?: ReactNode;
    registerMenu?: (menu: DocumentMenu | null) => void;
    showLayout: boolean;
}

function items(list: readonly Item[]) {
    return list
        .filter(isMenuItem)
        .map((item, index) => (
            <MenuItem
                key={`${item.type === 'social' ? item.url : item.text}:${index}`}
                item={item}
            />
        ));
}

function menuOptions(navigation: StandardNavigation, hasExtraItems: boolean) {
    const {leftItems = [], rightItems = []} = navigation.header ?? {};
    const controls = hasHeaderControls(navigation);
    const showMenu = hasExtraItems || controls || [...leftItems, ...rightItems].some(isMenuItem);
    const settingsIndex = rightItems.findIndex((item) => item.type === 'controls');
    const trailingSearch =
        settingsIndex >= 0 &&
        rightItems.findIndex((item) => item.type === 'search') > settingsIndex;

    const beforeControls = settingsIndex < 0 ? rightItems : rightItems.slice(0, settingsIndex);
    const afterControls = settingsIndex < 0 ? [] : rightItems.slice(settingsIndex + 1);

    return {controls, showMenu, trailingSearch, beforeControls, afterControls};
}

// Keep the same search input and settings mounted across both viewport sizes.
export function SiteNavigation({
    navigation,
    search,
    headerControls,
    projectActions,
    languageControl,
    registerMenu,
    showLayout,
}: Readonly<NavigationProps>) {
    const {logo, header} = navigation;
    const track = useNavigationAnalytics();
    const {leftItems = []} = header ?? {};
    const {lang} = useLang();
    const menuId = useId();
    const searchId = useId();
    const navigationRef = useRef<HTMLElement>(null);
    const menu = useRef<HTMLDivElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    const input = useRef<HTMLDivElement>(null);
    const searchToggle = useRef<HTMLButtonElement>(null);
    const [panel, setPanel] = useState<'menu' | 'search'>();
    const {controls, showMenu, trailingSearch, beforeControls, afterControls} = menuOptions(
        navigation,
        Boolean(registerMenu || languageControl),
    );
    const {
        messages: {search: messages},
        label,
    } = getLocale(lang);
    const searchLabel = messages.search_placeholder;

    const documents = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = documents.current;
        if (!container || !registerMenu || !window.matchMedia) return undefined;
        const media = window.matchMedia('(max-width: 900px)');

        function close() {
            setPanel(undefined);
            toggle.current?.focus();
        }

        const update = () => registerMenu(media.matches ? {container, close} : null);
        update();
        media.addEventListener('change', update);
        return () => {
            registerMenu(null);
            media.removeEventListener('change', update);
        };
    }, [registerMenu]);

    function focusSearch() {
        input.current?.querySelector<HTMLInputElement>('input:not([type="hidden"])')?.focus();
    }

    useEffect(() => {
        if (panel === 'search') focusSearch();
        if (panel === 'menu') {
            menu.current?.querySelector<HTMLElement>('a, summary, button')?.focus();
        }
    }, [panel]);

    useEffect(() => {
        const nav = navigationRef.current;
        if (!nav) return undefined;

        function dismiss(event: Event) {
            if (!(event.target instanceof Node)) return;
            for (const details of menu.current?.querySelectorAll('details[open]') ?? []) {
                if (!details.contains(event.target)) details.removeAttribute('open');
            }
            // UI Kit popups (settings and suggestions) are rendered through a portal.
            if (event.target instanceof Element && event.target.closest('.g-popup')) return;
            if (!nav?.contains(event.target)) setPanel(undefined);
        }

        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('focusin', dismiss);
        };
    }, []);

    function closeSearch() {
        setPanel(undefined);
        searchToggle.current?.focus();
    }

    function escape(event: KeyboardEvent<HTMLElement>) {
        if (event.key !== 'Escape' || event.defaultPrevented) return;
        // Gravity keeps focus on its trigger while the settings or language popover is open.
        if (!event.currentTarget.contains(event.target as Node)) return;
        if (panel === 'menu' && document.querySelector('.g-popover.g-popup_open')) return;

        const details = menu.current?.querySelector<HTMLDetailsElement>('details[open]');
        if (details) {
            details.open = false;
            details.querySelector('summary')?.focus();
        } else if (panel === 'menu') {
            setPanel(undefined);
            toggle.current?.focus();
        } else if (panel === 'search') {
            closeSearch();
        }
    }

    return (
        <nav
            className={styles.navigation}
            data-site-navigation=""
            ref={navigationRef}
            aria-label={lang === 'ru' ? 'Главное меню' : 'Main menu'}
            data-trailing-search={trailingSearch}
            onKeyDown={escape}
        >
            {logo && <Logo logo={logo} onClick={() => track('DOCS_HEADER-LOGO_CLICK')} />}
            {projectActions}
            <div
                data-site-menu=""
                className={styles.menu}
                id={menuId}
                ref={menu}
                data-open={panel === 'menu'}
            >
                {registerMenu && <div ref={documents} className={styles.documents} />}
                <div className={styles.left}>{items(leftItems)}</div>
                <div className={styles.right}>{items(beforeControls)}</div>
                {(controls || languageControl) && (
                    <div data-site-menu-settings="" className={styles.settings}>
                        {controls && <HeaderSettings showLayout={showLayout} />}
                        {languageControl}
                    </div>
                )}
                {afterControls.some(isMenuItem) && (
                    <div className={styles.right}>{items(afterControls)}</div>
                )}
            </div>
            <div data-site-actions="" className={styles.actions}>
                {headerControls && (
                    <div data-site-host-controls="" className={styles.host}>
                        {headerControls}
                    </div>
                )}
                {search && (
                    <>
                        <button
                            ref={searchToggle}
                            data-site-search-toggle=""
                            className={styles.openSearch}
                            type="button"
                            aria-label={searchLabel}
                            aria-expanded={panel === 'search'}
                            aria-controls={searchId}
                            onClick={() => setPanel('search')}
                        >
                            <Magnifier aria-hidden />
                        </button>
                        <div className={styles.search} id={searchId} data-open={panel === 'search'}>
                            <div ref={input} className={styles.field}>
                                {search}
                            </div>
                            {trailingSearch && (
                                <button
                                    type="button"
                                    className={styles.focusSearch}
                                    aria-label={searchLabel}
                                    onClick={focusSearch}
                                >
                                    <Magnifier aria-hidden />
                                </button>
                            )}
                            <button
                                type="button"
                                className={styles.closeSearch}
                                aria-label={label(
                                    'Close search',
                                    'Закрыть поиск',
                                    messages.search_close,
                                )}
                                onClick={closeSearch}
                            >
                                <Xmark aria-hidden />
                            </button>
                        </div>
                    </>
                )}
                {showMenu && (
                    <button
                        ref={toggle}
                        data-site-menu-toggle=""
                        className={styles.toggle}
                        type="button"
                        aria-label={lang === 'ru' ? 'Меню' : 'Menu'}
                        aria-expanded={panel === 'menu'}
                        aria-controls={menuId}
                        onClick={() => {
                            if (panel !== 'menu') track('DOCS_HEADER-SANDWICH-MENU_CLICK');
                            setPanel(panel === 'menu' ? undefined : 'menu');
                        }}
                    >
                        {panel === 'menu' ? <Xmark aria-hidden /> : <Bars aria-hidden />}
                    </button>
                )}
            </div>
        </nav>
    );
}

export function SiteFooter({footer}: {readonly footer: NavigationFooter}) {
    const components = useComponents();
    const {logo, menuItems, ...options} = footer;

    if (components) {
        return <components.CustomFooter {...options} logo={logo} menuItems={menuItems?.slice()} />;
    }

    // Keep footer links in static HTML, before the responsive menu measures its items.
    const clear = footer.view === 'clear';
    return (
        <footer className={styles.footer}>
            {!clear &&
                menuItems?.map(({url, text, target = '_blank'}) =>
                    url ? (
                        <a
                            key={`${url}:${text}`}
                            href={url}
                            target={target}
                            rel={target === '_blank' ? 'noopener noreferrer' : undefined}
                        >
                            {text}
                        </a>
                    ) : (
                        <span key={text}>{text}</span>
                    ),
                )}
            {footer.copyright && <small>{footer.copyright}</small>}
            {!clear && logo && <Logo logo={typeof logo === 'string' ? {icon: logo} : logo} />}
        </footer>
    );
}
