import {type MouseEvent, type ReactNode, useEffect, useRef} from 'react';

import {getLocale} from '@/client/shared/locale';
import {useLang} from '@/client/shared/uikit';

import styles from './mini-toc.module.css';

export interface MiniTocItem {
    id: string;
    text: string;
    href: string;
    level: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface MiniTocProps {
    items: readonly MiniTocItem[];
    ariaLabel: string;
    summary?: string;
    activeItemId?: string;
    onItemClick?: (item: MiniTocItem, event: MouseEvent<HTMLAnchorElement>) => void;
    emptyContent?: ReactNode;
    className?: string;
}

export function MiniToc(props: MiniTocProps) {
    const {items, ariaLabel, activeItemId, onItemClick, emptyContent, className} = props;

    const {lang} = useLang();
    const summary = props.summary?.trim();
    const messages = getLocale(lang).messages['mini-toc'];
    const hasSections = items.length > 1;
    const list = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const root = list.current;
        const active = root?.querySelector<HTMLElement>('[aria-current="location"]');
        if (!root || !active || !root.clientHeight) return;

        const {top, bottom} = active.getBoundingClientRect();
        const bounds = root.getBoundingClientRect();
        if (top < bounds.top || bottom > bounds.bottom) {
            root.scrollTop += (top + bottom - bounds.top - bounds.bottom) / 2;
        }
    }, [activeItemId, items]);

    if (items.length === 0 && !summary && emptyContent === undefined) {
        return null;
    }

    const firstLevel = Math.min(...items.map((item) => item.level));

    return (
        <nav
            aria-label={ariaLabel}
            className={[
                styles.miniToc,
                'dc-mini-toc dc-doc-page__content-mini-toc',
                items.length === 1 && !summary && 'dc-mini-toc_single',
                summary && !hasSections && 'dc-mini-toc_summary-only',
                className,
            ]
                .filter(Boolean)
                .join(' ')}
        >
            {summary && (
                <>
                    <h2
                        className={[
                            styles.title,
                            'dc-mini-toc__title dc-mini-toc__title_summary',
                        ].join(' ')}
                    >
                        {'annotation' in messages ? messages.annotation : 'In brief'}:
                    </h2>
                    <div className="dc-summary">
                        <p className="dc-summary__text">{summary}</p>
                    </div>
                </>
            )}
            {(hasSections || (items.length === 1 && !summary)) && (
                <>
                    <h2 className={`${styles.title} dc-mini-toc__title`}>{messages.title}:</h2>
                    <ul
                        ref={list}
                        className={`${styles.list} dc-mini-toc__sections dc-mini-toc__bottom`}
                    >
                        {items.map((item) => (
                            <li
                                key={item.id}
                                data-hash={item.id}
                                className={[
                                    'dc-mini-toc__section',
                                    item.level > firstLevel && 'dc-mini-toc__section_child',
                                    item.id === activeItemId && 'dc-mini-toc__section_active',
                                ]
                                    .filter(Boolean)
                                    .join(' ')}
                            >
                                <a
                                    href={item.href}
                                    data-router-shallow=""
                                    className={`${styles.link} dc-mini-toc__section-link`}
                                    aria-current={item.id === activeItemId ? 'location' : undefined}
                                    onClick={(event) => onItemClick?.(item, event)}
                                >
                                    {item.text}
                                </a>
                            </li>
                        ))}
                    </ul>
                </>
            )}
            {!summary && !items.length && emptyContent}
        </nav>
    );
}
