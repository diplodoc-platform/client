import {type ReactNode, useEffect, useId, useRef, useState} from 'react';

import {useComponents} from '@/client/shared/hooks/use-components';
import {useLang, useThemeValue} from '@/client/shared/uikit';

import {HeaderSettings} from './header-settings';
import {
    type Item,
    type Link,
    type NavigationFooter,
    type SiteLogo,
    type StandardNavigation,
    hasHeaderControls,
} from './model';
import styles from './site-navigation.module.css';

function Logo({logo}: {readonly logo: SiteLogo}) {
    const theme = useThemeValue();
    const dark = theme === 'dark' || theme === 'dark-hc';
    let image;
    if ('light' in logo) {
        image = dark ? logo.dark : logo.light;
    } else {
        image = logo;
    }
    const {lang} = useLang();
    const home = lang === 'ru' ? 'Главная' : 'Home';

    return (
        <a className={styles.logo} href={logo.url ?? '/'}>
            {image.icon && <img src={image.icon} alt={image.alt ?? (image.text ? '' : home)} />}
            {image.text ?? (image.icon ? null : (image.alt ?? home))}
        </a>
    );
}

function HeaderLink({item}: {readonly item: Link}) {
    return (
        <a
            href={item.url}
            target={item.target}
            title={item.urlTitle}
            rel={item.target === '_blank' ? 'noopener noreferrer' : undefined}
        >
            {item.text}
        </a>
    );
}

function MenuItem({item}: {readonly item: Extract<Item, {text: string}>}) {
    if (item.type === 'link') return <HeaderLink item={item} />;

    return (
        <details className={styles.dropdown}>
            <summary>{item.text}</summary>
            <div className={styles.popup}>
                {item.items.map((link, index) => (
                    <HeaderLink key={`${link.url}:${index}`} item={link} />
                ))}
            </div>
        </details>
    );
}

interface NavigationProps {
    navigation: StandardNavigation;
    search?: ReactNode;
    showLayout: boolean;
}

/** One copy of the search input and settings stays available across both viewport sizes. */
function items(list: readonly Item[]) {
    return list.map((item, index) =>
        'text' in item ? <MenuItem key={`${item.text}:${index}`} item={item} /> : null,
    );
}

export function SiteNavigation({navigation, search, showLayout}: Readonly<NavigationProps>) {
    const {logo, header} = navigation;
    const {leftItems = [], rightItems = []} = header ?? {};
    const {lang} = useLang();
    const menuId = useId();
    const navigationRef = useRef<HTMLElement>(null);
    const toggle = useRef<HTMLButtonElement>(null);
    const [expanded, setExpanded] = useState(false);
    const showMenu = [...leftItems, ...rightItems].some((item) => 'text' in item);

    useEffect(() => {
        const nav = navigationRef.current;
        if (!nav) return undefined;

        function dismiss(event: Event) {
            if (!(event.target instanceof Node)) return;
            for (const details of nav?.querySelectorAll('details[open]') ?? []) {
                if (!details.contains(event.target)) details.removeAttribute('open');
            }
            if (!nav?.contains(event.target)) setExpanded(false);
        }

        function escape(event: KeyboardEvent) {
            if (event.key !== 'Escape') return;

            const details = nav?.querySelector<HTMLDetailsElement>('details[open]');
            if (details) {
                details.open = false;
                details.querySelector('summary')?.focus();
            } else if (expanded) {
                setExpanded(false);
                toggle.current?.focus();
            }
        }

        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
        nav.addEventListener('keydown', escape);
        return () => {
            document.removeEventListener('pointerdown', dismiss);
            document.removeEventListener('focusin', dismiss);
            nav.removeEventListener('keydown', escape);
        };
    }, [expanded]);

    return (
        <nav
            className={styles.navigation}
            ref={navigationRef}
            aria-label={lang === 'ru' ? 'Главное меню' : 'Main menu'}
        >
            {logo && <Logo logo={logo} />}
            {showMenu && (
                <button
                    ref={toggle}
                    className={styles.toggle}
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={menuId}
                    onClick={() => setExpanded(!expanded)}
                >
                    {lang === 'ru' ? 'Меню' : 'Menu'}
                </button>
            )}
            <div className={styles.menu} id={menuId}>
                {items(leftItems)}
                <div className={styles.search}>{search}</div>
                {items(rightItems)}
            </div>
            {hasHeaderControls(navigation) && <HeaderSettings showLayout={showLayout} />}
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
