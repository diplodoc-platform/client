import type {MouseEvent, ReactNode} from 'react';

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
    activeItemId?: string;
    onItemClick?: (item: MiniTocItem, event: MouseEvent<HTMLAnchorElement>) => void;
    emptyContent?: ReactNode;
    className?: string;
}

export function MiniToc(props: MiniTocProps) {
    const {items, ariaLabel, activeItemId, onItemClick, emptyContent, className} = props;

    if (items.length === 0 && emptyContent === undefined) {
        return null;
    }

    const firstLevel = Math.min(...items.map((item) => item.level));

    return (
        <nav
            aria-label={ariaLabel}
            className={[styles.miniToc, 'dc-mini-toc dc-doc-page__content-mini-toc', className]
                .filter(Boolean)
                .join(' ')}
        >
            {items.length ? (
                <>
                    <div className={`${styles.title} dc-mini-toc__title`}>{ariaLabel}</div>
                    <ul className={`${styles.list} dc-mini-toc__bottom`}>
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
                                style={{
                                    paddingInlineStart: `calc(${item.level - firstLevel} * var(--g-spacing-3, 12px))`,
                                }}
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
            ) : (
                emptyContent
            )}
        </nav>
    );
}
