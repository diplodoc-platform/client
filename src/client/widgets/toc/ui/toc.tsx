import {type MouseEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState} from 'react';

import styles from './toc.module.css';

export interface TocItem {
    id: string;
    text: string;
    href?: string;
    external?: boolean;
    items?: readonly TocItem[];
}

export interface TocProps {
    items: readonly TocItem[];
    ariaLabel: string;
    activeItemId?: string;
    expandedItemIds?: readonly string[];
    defaultExpandedItemIds?: readonly string[];
    onExpandedChange?: (expandedItemIds: readonly string[]) => void;
    onItemClick?: (item: TocItem, event: MouseEvent<HTMLAnchorElement>) => void;
    emptyContent?: ReactNode;
    className?: string;
}

function findActiveAncestors(items: readonly TocItem[], activeItemId?: string): string[] {
    if (activeItemId === undefined) {
        return [];
    }

    return findItemPath(items, activeItemId)?.slice(0, -1) ?? [];
}

function findItemPath(items: readonly TocItem[], activeItemId: string): string[] | undefined {
    for (const item of items) {
        if (item.id === activeItemId) {
            return [item.id];
        }

        const path = item.items && findItemPath(item.items, activeItemId);

        if (path) {
            return [item.id, ...path];
        }
    }

    return undefined;
}

export function Toc(props: TocProps) {
    const {
        items,
        ariaLabel,
        activeItemId,
        expandedItemIds,
        defaultExpandedItemIds = [],
        onExpandedChange,
        onItemClick,
        emptyContent,
        className,
    } = props;
    const instanceId = useId();
    const activeAncestors = useMemo(
        () => findActiveAncestors(items, activeItemId),
        [items, activeItemId],
    );
    const [localExpandedIds, setLocalExpandedIds] = useState<readonly string[]>(() => [
        ...new Set([...defaultExpandedItemIds, ...activeAncestors]),
    ]);
    const previousActivePath = useRef({id: activeItemId, ancestors: activeAncestors});
    const expandedIds = expandedItemIds ?? localExpandedIds;

    useEffect(() => {
        const previousPath = previousActivePath.current;
        previousActivePath.current = {id: activeItemId, ancestors: activeAncestors};

        if (expandedItemIds !== undefined) {
            return;
        }

        if (
            previousPath.id === activeItemId &&
            previousPath.ancestors.length === activeAncestors.length &&
            previousPath.ancestors.every((id, index) => id === activeAncestors.at(index))
        ) {
            return;
        }

        setLocalExpandedIds((previous) => {
            const addedIds = activeAncestors.filter((id) => !previous.includes(id));

            return addedIds.length ? [...previous, ...addedIds] : previous;
        });
    }, [activeAncestors, activeItemId, expandedItemIds]);

    if (items.length === 0 && emptyContent === undefined) {
        return null;
    }

    function toggleItem(id: string) {
        const next = expandedIds.includes(id)
            ? expandedIds.filter((expandedId) => expandedId !== id)
            : [...expandedIds, id];

        if (expandedItemIds === undefined) {
            setLocalExpandedIds(next);
        }

        onExpandedChange?.(next);
    }

    function renderItems(currentItems: readonly TocItem[], parentPath: string): ReactNode {
        return currentItems.map((item, index) => {
            const path = `${parentPath}-${index}`;
            const childrenId = `${instanceId}${path}`;
            const hasChildren = Boolean(item.items?.length);
            const hasHref = item.href !== undefined;
            const expanded = expandedIds.includes(item.id);
            const active = item.id === activeItemId;

            return (
                <li
                    key={item.id}
                    className={[
                        'dc-toc__list-item',
                        !parentPath && 'dc-toc__list-item_main',
                        active && 'dc-toc__list-item_active',
                        hasChildren && expanded && 'dc-toc__list-item_opened',
                    ]
                        .filter(Boolean)
                        .join(' ')}
                >
                    <div className={styles.row}>
                        {hasChildren && (
                            <button
                                type="button"
                                className={styles.toggle}
                                aria-label={hasHref ? item.text : undefined}
                                aria-expanded={expanded}
                                aria-controls={childrenId}
                                onClick={() => toggleItem(item.id)}
                            >
                                <span aria-hidden="true">{expanded ? '▾' : '▸'}</span>
                                {!hasHref && <span>{item.text}</span>}
                            </button>
                        )}
                        {hasHref ? (
                            <a
                                href={item.href}
                                className={styles.link}
                                aria-current={active ? 'page' : undefined}
                                onClick={(event) => onItemClick?.(item, event)}
                            >
                                {item.text}
                            </a>
                        ) : (
                            !hasChildren && <span className={styles.label}>{item.text}</span>
                        )}
                    </div>
                    {hasChildren && (
                        <ul id={childrenId} className={styles.list} hidden={!expanded}>
                            {expanded && renderItems(item.items ?? [], path)}
                        </ul>
                    )}
                </li>
            );
        });
    }

    return (
        <nav
            aria-label={ariaLabel}
            className={[styles.toc, 'dc-toc', className].filter(Boolean).join(' ')}
        >
            {items.length ? (
                <ul className={`${styles.list} dc-toc__list`}>{renderItems(items, '')}</ul>
            ) : (
                emptyContent
            )}
        </nav>
    );
}
