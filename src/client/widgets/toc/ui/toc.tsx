import {type MouseEvent, type ReactNode, useEffect, useId, useMemo, useRef, useState} from 'react';

import {ArrowToggle} from '@gravity-ui/uikit';

import {useIsSSR} from '@/client/shared/hooks';
import {useNavigationAnalytics} from '@/client/shared/navigation-analytics';

import styles from './toc.module.css';

// Closed branches still supply links without JS, but their decorative icons are never visible.
function renderToggleIcon(visible: boolean, expanded: boolean) {
    if (!visible) return null;

    return (
        <span aria-hidden="true" className={styles.icon}>
            <ArrowToggle direction={expanded ? 'bottom' : 'right'} />
        </span>
    );
}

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

const rowClass = [styles.row, 'dc-toc-item__text'].filter(Boolean).join(' ');
const clickableRowClass = `${rowClass} dc-toc-item__text_clicable`;
const linkClass = `${styles.link} dc-toc-item__link`;

function groupState(item: TocItem, expandedIds: ReadonlySet<string>) {
    const hasChildren = Boolean(item.items?.length);
    const labeled = item.labeled === true;

    return {
        hasChildren,
        labeled,
        collapsible: hasChildren && !labeled,
        expanded: hasChildren && (labeled || expandedIds.has(item.id)),
    };
}

function initialGroups(items: readonly TocItem[], groups: string[] = []): string[] {
    for (const item of items) {
        if (!item.items?.length) continue;
        if (item.expanded) groups.push(item.id);
        initialGroups(item.items, groups);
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

    const expandedSet = new Set(expandedIds);

    function toggleItem(id: string) {
        const next = expandedSet.has(id)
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
        const baseClass = parentPath
            ? 'dc-toc__list-item'
            : 'dc-toc__list-item dc-toc__list-item_main';

        return currentItems.map((item, index) => {
            const {hasChildren, labeled, collapsible, expanded} = groupState(item, expandedSet);
            const path = hasChildren ? `${parentPath}-${index}` : '';
            const childrenId = hasChildren ? `${instanceId}${path}` : undefined;
            const hasHref = item.href !== undefined;
            const active = item.id === activeItemId;

            let itemClass = baseClass;
            if (labeled) itemClass += ' dc-toc__list-item_labeled';
            if (active) itemClass += ' dc-toc__list-item_active';
            if (expanded) itemClass += ' dc-toc__list-item_opened';

            const row = hasHref || collapsible ? clickableRowClass : rowClass;

            return (
                <li key={item.id} className={itemClass}>
                    <div
                        ref={visible && active ? revealActiveItem : undefined}
                        className={active ? `${row} dc-toc-item__text_active` : row}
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
                                {renderToggleIcon(visible, expanded)}
                                {!hasHref && <span>{item.text}</span>}
                            </button>
                        )}
                        {hasHref ? (
                            <a
                                href={item.href}
                                className={linkClass}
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
