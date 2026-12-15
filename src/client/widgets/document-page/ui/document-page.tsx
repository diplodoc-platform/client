import {type FC, type ReactNode, useContext, useEffect, useId, useRef, useState} from 'react';

import {createPortal} from 'react-dom';
import ArrowShapeTurnUpRight from '@gravity-ui/icons/ArrowShapeTurnUpRight';
import Bars from '@gravity-ui/icons/Bars';
import ChevronDown from '@gravity-ui/icons/ChevronDown';
import SquareListUl from '@gravity-ui/icons/SquareListUl';

import {DocumentMenuContext} from '@/client/shared/document-menu';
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
        readonly outlineLabel?: string;
    };
    aside?: ReactNode;
    beforeArticle?: ReactNode;
    afterArticle?: ReactNode;
    contentId?: string;
    /** The embedded renderer supplies its own main landmark. */
    contentOwnsMain?: boolean;
    className?: string;
    wide?: boolean;
}

function SharePage() {
    const {lang} = useLang();
    const [copied, setCopied] = useState(false);
    const label = lang === 'ru' ? 'Поделиться' : 'Share';
    const confirmation = lang === 'ru' ? 'Ссылка скопирована' : 'Link copied';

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

function PageNavigation({
    navigation,
    mobileNavigation,
    outlineId,
}: Readonly<Pick<DocumentPageProps, 'navigation' | 'mobileNavigation'> & {outlineId: string}>) {
    const id = useId();
    if (!mobileNavigation) return navigation;
    const {label, pageKey, section, outlineLabel} = mobileNavigation;

    // The panels remain in the desktop reading order. Grouping the native
    // disclosures also makes them mutually exclusive before hydration.
    return (
        <>
            <div key={pageKey} className={styles.toolbar}>
                <details name={id} className={styles.disclosure} suppressHydrationWarning>
                    <summary aria-controls={id} aria-label={label}>
                        <Bars aria-hidden />
                        {label}
                    </summary>
                </details>
                {section && (
                    <details name={id} className={styles.outline} suppressHydrationWarning>
                        <summary aria-label={outlineLabel} aria-details={outlineId}>
                            <SquareListUl width={20} height={20} aria-hidden />
                            <span>{section}</span>
                            <ChevronDown aria-hidden />
                        </summary>
                    </details>
                )}
                <SharePage />
            </div>
            <div id={id} className={styles.panel}>
                {navigation}
            </div>
        </>
    );
}

export const DocumentPage: FC<DocumentPageProps> = (props) => {
    const {afterArticle, aside, beforeArticle, children, className, contentId, navigation} = props;
    const outlineId = useId();
    const menu = useContext(DocumentMenuContext);
    const compactMenu = props.mobileNavigation && !props.mobileNavigation.section ? menu : null;
    const root = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = root.current;
        if (!element || !props.mobileNavigation) return undefined;

        const target = compactMenu?.container ?? element;
        function close(event: MouseEvent | KeyboardEvent) {
            const escape = event instanceof KeyboardEvent && event.key === 'Escape';
            const link =
                event instanceof MouseEvent &&
                event.target instanceof Element &&
                event.target.closest('a');
            if (!escape && !link) return;

            if (compactMenu) {
                compactMenu.close();
                return;
            }

            const details = target.querySelector<HTMLDetailsElement>(
                `.${styles.toolbar} details[open]`,
            );
            if (!details) return;
            details.open = false;
            if (escape) details.querySelector('summary')?.focus();
        }

        target.addEventListener('keydown', close);
        target.addEventListener('click', close);
        return () => {
            target.removeEventListener('keydown', close);
            target.removeEventListener('click', close);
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
        props.mobileNavigation && !compactMenu && styles.collapsible,
        hasAside && styles.withAside,
        props.wide && styles.wide,
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div ref={root} className={pageClassName}>
            {hasNavigation &&
                (compactMenu ? (
                    createPortal(navigation, compactMenu.container)
                ) : (
                    <div className={styles.navigation}>
                        <PageNavigation
                            navigation={navigation}
                            mobileNavigation={props.mobileNavigation}
                            outlineId={outlineId}
                        />
                    </div>
                ))}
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
        </div>
    );
};
