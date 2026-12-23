import {type MouseEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState} from 'react';

import {ArrowToggle} from '@gravity-ui/uikit';

import {useIsSSR} from '@/client/shared/hooks';
import {useNavigationAnalytics} from '@/client/shared/navigation-analytics';

import styles from './toc.module.css';

export interface TocItem {
    id: string;
    text: string;
    href?: string;
    external?: boolean;
    /** Initial disclosure from the document, before the reader changes it. */
    expanded?: boolean;
    /** A section label keeps its entries visible without a disclosure button. */
    labeled?: boolean;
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

function groupState(item: TocItem, expandedIds: readonly string[]) {
    const hasChildren = Boolean(item.items?.length);
    const labeled = item.labeled === true;

    return {
        hasChildren,
        labeled,
        expanded: labeled || expandedIds.includes(item.id),
        collapsible: hasChildren && !labeled,
    };
}

function initialGroups(items: readonly TocItem[]): string[] {
    const groups: string[] = [];
    for (const item of items) {
        if (!item.items?.length) continue;
        if (item.expanded) groups.push(item.id);
        groups.push(...initialGroups(item.items));
    }

    return groups;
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

// Reveal the active row in the nearest scrolling panel. scrollIntoView would
// also move the document and override a fragment or the browser's Back position.
function revealActiveItem(row: HTMLDivElement | null) {
    if (!row || row.closest('[hidden]')) return;

    for (
        let panel = row.parentElement;
        panel && panel !== document.body;
        panel = panel.parentElement
    ) {
        if (panel.scrollHeight <= panel.clientHeight) continue;
        if (!['auto', 'scroll'].includes(getComputedStyle(panel).overflowY)) continue;

        const bounds = panel.getBoundingClientRect();
        const {top, bottom} = row.getBoundingClientRect();
        if (top < bounds.top || bottom > bounds.bottom) {
            panel.scrollTop += (top + bottom - bounds.top - bounds.bottom) / 2;
        }
        break;
    }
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
    // Preserve a complete no-script document, but only mount expanded branches
    // once the reader owns the disclosure controls.
    const isServer = useIsSSR();
    const track = useNavigationAnalytics();
    const instanceId = useId();
    const activeAncestors = useMemo(
        () => findActiveAncestors(items, activeItemId),
        [items, activeItemId],
    );
    const [localExpandedIds, setLocalExpandedIds] = useState<readonly string[]>(() => [
        ...new Set([...initialGroups(items), ...defaultExpandedItemIds, ...activeAncestors]),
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

    function renderBranch(item: TocItem, path: string, expanded: boolean, visible: boolean) {
        if (!item.items || (!expanded && !isServer)) return null;

        return renderItems(item.items, path, visible && expanded);
    }

    function renderItems(
        currentItems: readonly TocItem[],
        parentPath: string,
        visible = true,
    ): ReactNode {
        return currentItems.map((item, index) => {
            const path = `${parentPath}-${index}`;
            const childrenId = `${instanceId}${path}`;
            const {hasChildren, labeled, expanded, collapsible} = groupState(item, expandedIds);
            const hasHref = item.href !== undefined;
            const active = item.id === activeItemId;

            return (
                <li
                    key={item.id}
                    className={[
                        'dc-toc__list-item',
                        !parentPath && 'dc-toc__list-item_main',
                        labeled && 'dc-toc__list-item_labeled',
                        active && 'dc-toc__list-item_active',
                        hasChildren && expanded && 'dc-toc__list-item_opened',
                    ]
                        .filter(Boolean)
                        .join(' ')}
                >
                    <div
                        ref={visible && active ? revealActiveItem : undefined}
                        className={[
                            styles.row,
                            'dc-toc-item__text',
                            (hasHref || collapsible) && 'dc-toc-item__text_clicable',
                            active && 'dc-toc-item__text_active',
                        ]
                            .filter(Boolean)
                            .join(' ')}
                    >
                        {collapsible && (
                            <button
                                type="button"
                                className={hasHref ? styles.arrow : styles.toggle}
                                aria-label={hasHref ? item.text : undefined}
                                aria-expanded={expanded}
                                aria-controls={childrenId}
                                onClick={() => {
                                    if (!hasHref) track('DOCS_TOC_ITEM_CLICK');
                                    toggleItem(item.id);
                                }}
                            >
                                <span aria-hidden="true" className={styles.icon}>
                                    <ArrowToggle direction={expanded ? 'bottom' : 'right'} />
                                </span>
                                {!hasHref && <span>{item.text}</span>}
                            </button>
                        )}
                        {hasHref ? (
                            <a
                                href={item.href}
                                className={`${styles.link} dc-toc-item__link`}
                                aria-current={active ? 'page' : undefined}
                                onClick={(event) => {
                                    track('DOCS_TOC_ITEM_CLICK', item.href);
                                    onItemClick?.(item, event);
                                }}
                            >
                                {item.text}
                            </a>
                        ) : (
                            !collapsible && <span className={styles.label}>{item.text}</span>
                        )}
                    </div>
                    {hasChildren && (
                        <ul id={childrenId} className={styles.list} hidden={!expanded}>
                            {renderBranch(item, path, expanded, visible)}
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
