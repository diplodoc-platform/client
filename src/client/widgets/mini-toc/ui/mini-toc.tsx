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
            className={[styles.miniToc, className].filter(Boolean).join(' ')}
        >
            {items.length ? (
                <ul className={styles.list}>
                    {items.map((item) => (
                        <li
                            key={item.id}
                            style={{
                                paddingInlineStart: `calc(${item.level - firstLevel} * var(--g-spacing-3, 12px))`,
                            }}
                        >
                            <a
                                href={item.href}
                                className={styles.link}
                                aria-current={item.id === activeItemId ? 'location' : undefined}
                                onClick={(event) => onItemClick?.(item, event)}
                            >
                                {item.text}
                            </a>
                        </li>
                    ))}
                </ul>
            ) : (
                emptyContent
            )}
        </nav>
    );
}
