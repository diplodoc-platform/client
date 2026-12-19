import {type FC, type ReactNode, useContext, useEffect, useId, useRef, useState} from 'react';

import {createPortal} from 'react-dom';
import {Button} from '@gravity-ui/uikit';
import ArrowShapeTurnUpRight from '@gravity-ui/icons/ArrowShapeTurnUpRight';
import ArrowUp from '@gravity-ui/icons/ArrowUp';
import Bars from '@gravity-ui/icons/Bars';
import ChevronDown from '@gravity-ui/icons/ChevronDown';
import Xmark from '@gravity-ui/icons/Xmark';
import SquareListUl from '@gravity-ui/icons/SquareListUl';

import {DocumentMenuContext} from '@/client/shared/document-menu';
import {getLocale} from '@/client/shared/locale';
import {useLang} from '@/client/shared/uikit';

import styles from './document-page.module.css';

export interface DocumentPageProps {
    children: ReactNode;
    navigation?: ReactNode;
    /** Show a native disclosure on narrow screens. A new page key closes it. */
    mobileNavigation?: {
        readonly label: string;
        readonly pageKey: string;
        readonly section?: string;
        readonly title?: string;
        readonly outlineLabel?: string;
    };
    aside?: ReactNode;
    beforeArticle?: ReactNode;
    afterArticle?: ReactNode;
    contentId?: string;
    /** Link to contentId, qualified when the document uses a shared base URL. */
    skipLinkHref?: string;
    backToTop?: boolean;
    /** The embedded renderer supplies its own main landmark. */
    contentOwnsMain?: boolean;
    className?: string;
    wide?: boolean;
}

function BackToTop() {
    const {lang} = useLang();
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        let previous = window.scrollY;
        function update() {
            const current = window.scrollY;
            setVisible(window.innerWidth < 769 ? current > 0 && current < previous : current > 400);
            previous = current;
        }

        update();
        window.addEventListener('scroll', update, {passive: true});
        window.addEventListener('resize', update);
        return () => {
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
        };
    }, []);

    if (!visible) return null;

    return (
        <Button
            className={`${styles.backToTop} dc-back-to-top`}
            view="raised"
            size="m"
            aria-label={lang === 'ru' ? 'Наверх' : 'Back to top'}
            onClick={() => window.scrollTo({top: 0, behavior: 'auto'})}
        >
            <Button.Icon>
                <ArrowUp aria-hidden />
            </Button.Icon>
        </Button>
    );
}

function SharePage() {
    const {lang} = useLang();
    const [copied, setCopied] = useState(false);
    const {share: messages} = getLocale(lang).messages;
    const label = messages['share-text'];
    const confirmation = messages['link-copied-text'];

    useEffect(() => {
        if (!copied) return undefined;
        const timer = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(timer);
    }, [copied]);

    async function share() {
        const url = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({title: document.title, url});
                return;
            }

            await navigator.clipboard.writeText(url);
            setCopied(true);
        } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return;
            window.prompt(label, url);
        }
    }

    return (
        <button type="button" className={styles.share} aria-label={label} onClick={share}>
            <ArrowShapeTurnUpRight width={20} height={20} aria-hidden />
            <span role="status">{copied && confirmation}</span>
        </button>
    );
}

// Once the document tree lives in the site menu, the second row is only
// needed while navigating. Keep the primary navigation available on every scroll.
function useCompactToolbar(enabled: boolean, pageKey?: string) {
    const [hidden, setHidden] = useState(false);

    useEffect(() => {
        setHidden(false);
        if (!enabled) return undefined;

        let previous = window.scrollY;
        function update() {
            const current = Math.max(0, window.scrollY);
            if (previous === current) return;
            setHidden(current > 55 && current > previous);
            previous = current;
        }

        window.addEventListener('scroll', update, {passive: true});
        return () => window.removeEventListener('scroll', update);
    }, [enabled, pageKey]);

    return hidden;
}

function PageNavigation({
    navigation,
    mobileNavigation,
    outlineId,
    menu,
}: Readonly<
    Pick<DocumentPageProps, 'navigation' | 'mobileNavigation'> & {
        outlineId: string;
        menu: React.ContextType<typeof DocumentMenuContext>;
    }
>) {
    const id = useId();
    const hidden = useCompactToolbar(
        Boolean(menu && mobileNavigation?.section),
        mobileNavigation?.pageKey,
    );
    if (!mobileNavigation) return navigation;
    const {label, pageKey, section, title, outlineLabel} = mobileNavigation;

    const tree = menu ? (
        createPortal(navigation, menu.container)
    ) : (
        <div id={id} className={styles.panel}>
            {navigation}
        </div>
    );
    if (menu && !section) return tree;

    // The panels remain in the desktop reading order. Grouping the native
    // disclosures also makes them mutually exclusive before hydration.
    return (
        <>
            <div
                key={pageKey}
                className={styles.toolbar}
                data-document-toolbar=""
                data-scroll-hidden={hidden || undefined}
            >
                {!menu && (
                    <details name={id} className={styles.disclosure} suppressHydrationWarning>
                        <summary aria-controls={id} aria-label={label}>
                            <Bars aria-hidden width={20} height={20} />
                            <Xmark aria-hidden width={20} height={20} />
                            {label}
                        </summary>
                    </details>
                )}
                {section && (
                    <details name={id} className={styles.outline} suppressHydrationWarning>
                        <summary aria-label={outlineLabel} aria-controls={outlineId}>
                            <SquareListUl width={20} height={20} aria-hidden />
                            <span>{section}</span>
                            <ChevronDown aria-hidden />
                        </summary>
                    </details>
                )}
                {!section && title && <span className={styles.pageTitle}>{title}</span>}
                <SharePage />
            </div>
            {tree}
        </>
    );
}

export const DocumentPage: FC<DocumentPageProps> = (props) => {
    const {afterArticle, aside, beforeArticle, children, className, contentId, navigation} = props;
    const {lang} = useLang();
    const outlineId = useId();
    const menu = useContext(DocumentMenuContext);
    const compactMenu = props.mobileNavigation ? menu : null;
    const showToolbar = props.mobileNavigation && (!compactMenu || props.mobileNavigation.section);
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = root.current;
        if (!element || !props.mobileNavigation) return undefined;

        const close = (event: MouseEvent | KeyboardEvent) => {
            const escape = event instanceof KeyboardEvent && event.key === 'Escape';
            const link =
                event instanceof MouseEvent &&
                event.target instanceof Element &&
                event.target.closest('a');
            if (!escape && !link) return;

            if (compactMenu && event.currentTarget === compactMenu.container) {
                compactMenu.close();
                return;
            }

            const details = element.querySelector<HTMLDetailsElement>(
                `.${styles.toolbar} details[open]`,
            );
            if (!details) return;
            details.open = false;
            if (escape) details.querySelector('summary')?.focus();
        };

        // The site menu lives outside the article. Its toggle or search can take
        // focus while the native outline is still open.
        const dismissOutline = (event: FocusEvent) => {
            if (event.target instanceof Node && !element.contains(event.target)) {
                element.querySelector(`.${styles.outline}[open]`)?.removeAttribute('open');
            }
        };

        if (compactMenu) document.addEventListener('focusin', dismissOutline);
        const targets = compactMenu ? [element, compactMenu.container] : [element];
        for (const target of targets) {
            target.addEventListener('keydown', close);
            target.addEventListener('click', close);
        }
        return () => {
            if (compactMenu) document.removeEventListener('focusin', dismissOutline);
            for (const target of targets) {
                target.removeEventListener('keydown', close);
                target.removeEventListener('click', close);
            }
        };
    }, [props.mobileNavigation, compactMenu]);

    const Content = props.contentOwnsMain ? 'div' : 'main';
    const hasNavigation =
        navigation !== undefined && navigation !== null && typeof navigation !== 'boolean';
    const hasAside = aside !== undefined && aside !== null && typeof aside !== 'boolean';
    const pageClassName = [
        styles.page,
        'dc-doc-layout dc-doc-page',
        hasNavigation && styles.withNavigation,
        showToolbar && styles.collapsible,
        hasAside && styles.withAside,
        props.wide && styles.wide,
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div ref={root} className={pageClassName}>
            {props.skipLinkHref && contentId && (
                <a
                    className={styles.skipLink}
                    href={props.skipLinkHref}
                    onClick={(event) => {
                        const content = event.currentTarget.ownerDocument.getElementById(contentId);
                        if (!content) return;
                        event.preventDefault();
                        content.focus();
                    }}
                >
                    {lang === 'ru' ? 'Перейти к содержимому' : 'Skip to content'}
                </a>
            )}
            {hasNavigation && (
                <div className={styles.navigation}>
                    <PageNavigation
                        navigation={navigation}
                        mobileNavigation={props.mobileNavigation}
                        outlineId={outlineId}
                        menu={compactMenu}
                    />
                </div>
            )}
            <Content className={`${styles.content} dc-doc-page__main`} id={contentId} tabIndex={-1}>
                {beforeArticle}
                {children}
                {afterArticle}
            </Content>
            {hasAside && (
                <aside id={outlineId} className={`${styles.aside} dc-doc-page__aside`}>
                    {aside}
                </aside>
            )}
            {props.backToTop && <BackToTop />}
        </div>
    );
};
