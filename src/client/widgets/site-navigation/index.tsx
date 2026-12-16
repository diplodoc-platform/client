import {type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState} from 'react';

import Bars from '@gravity-ui/icons/Bars';
import ChevronDown from '@gravity-ui/icons/ChevronDown';
import Magnifier from '@gravity-ui/icons/Magnifier';
import Xmark from '@gravity-ui/icons/Xmark';
import {Button, Label} from '@gravity-ui/uikit';

import type {DocumentMenu} from '@/client/shared/document-menu';
import {useComponents} from '@/client/shared/hooks/use-components';
import {useLang, useThemeValue} from '@/client/shared/uikit';

import {HeaderSettings} from './header-settings';
import {
    type Column,
    type Item,
    type MenuLink,
    type NavigationFooter,
    type SiteLogo,
    type StandardNavigation,
    hasHeaderControls,
} from './model';
import grouped from './grouped-menu.module.css';
import styles from './site-navigation.module.css';

function Logo({logo}: {readonly logo: SiteLogo}) {
    const theme = useThemeValue();
    const dark = theme === 'dark' || theme === 'dark-hc';
    let image;
    if ('light' in logo) {
        image = dark && logo.dark ? logo.dark : logo.light;
    } else {
        image = logo;
    }
    const {lang} = useLang();
    const home = lang === 'ru' ? 'Главная' : 'Home';

    const label = image.text ?? (image.icon ? null : (image.alt ?? home));

    return (
        <a
            data-site-logo=""
            className={styles.logo}
            href={image.url ?? logo.url ?? '/'}
            title={image.urlTitle ?? logo.urlTitle}
        >
            {image.icon && <img src={image.icon} alt={image.alt ?? (image.text ? '' : home)} />}
            {label && <span>{label}</span>}
        </a>
    );
}

function HeaderLink({item}: {readonly item: MenuLink | Extract<Item, {type: 'button'}>}) {
    const props = {
        href: item.url ?? item.href,
        target: item.target,
        title: item.urlTitle,
        rel: item.target === '_blank' ? 'noopener noreferrer' : undefined,
    };
    const icon = item.icon && <img className={styles.icon} src={item.icon} alt="" />;

    if (item.type === 'button') {
        return (
            <Button
                {...props}
                size="l"
                view={item.theme === 'monochrome' ? 'contrast' : item.theme}
            >
                {icon}
                {item.text}
            </Button>
        );
    }

    return (
        <a {...props}>
            {icon}
            {item.text}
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

function MenuItem({item}: {readonly item: Extract<Item, {text: string}>}) {
    if (item.type === 'label') return <Label theme={item.theme}>{item.text}</Label>;
    if (item.type !== 'dropdown') return <HeaderLink item={item} />;

    const popup = item.items.some((child) => child.type === 'column')
        ? `${styles.popup} ${grouped.columns}`
        : styles.popup;

    return (
        <details className={styles.dropdown}>
            <summary>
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
    return list.map((item, index) =>
        'text' in item ? <MenuItem key={`${item.text}:${index}`} item={item} /> : null,
    );
}

function menuOptions(navigation: StandardNavigation, hasExtraItems: boolean) {
    const {leftItems = [], rightItems = []} = navigation.header ?? {};
    const controls = hasHeaderControls(navigation);
    const showMenu =
        hasExtraItems || controls || [...leftItems, ...rightItems].some((item) => 'text' in item);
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
    const searchLabel = lang === 'ru' ? 'Поиск' : 'Search';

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
            {logo && <Logo logo={logo} />}
            {projectActions}
            <div className={styles.menu} id={menuId} ref={menu} data-open={panel === 'menu'}>
                {registerMenu && <div ref={documents} className={styles.documents} />}
                <div className={styles.left}>{items(leftItems)}</div>
                <div className={styles.right}>{items(beforeControls)}</div>
                {(controls || languageControl) && (
                    <div className={styles.settings}>
                        {controls && <HeaderSettings showLayout={showLayout} />}
                        {languageControl}
                    </div>
                )}
                {afterControls.some((item) => 'text' in item) && (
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
                                aria-label={lang === 'ru' ? 'Закрыть поиск' : 'Close search'}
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
                        onClick={() => setPanel(panel === 'menu' ? undefined : 'menu')}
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
