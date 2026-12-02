/**
 * Builds the breadcrumb trail for the current page from the table of
 * contents shipped with the static build.
 *
 * The server viewer receives `breadcrumbs` with the page data, but static
 * builds do not include them, so `DocPage` never renders its `Breadcrumbs`.
 * This helper derives the same trail on the client from `data.toc` so the
 * static build shows breadcrumbs too.
 */

export interface BreadcrumbsTocItem {
    name: string;
    href?: string;
    items?: BreadcrumbsTocItem[];
}

export interface BreadcrumbsToc {
    title?: string;
    href?: string;
    items?: BreadcrumbsTocItem[];
}

export interface Breadcrumb {
    name: string;
    url?: string;
}

function normalizePath(value: string): string {
    return value
        .split(/[?#]/, 1)[0]
        .replace(/\.html$/, '')
        .replace(/^\/+|\/+$/g, '');
}

function hrefMatches(pathname: string, href: string): boolean {
    const path = normalizePath(pathname);
    const target = normalizePath(href);

    if (!target) {
        return false;
    }

    // Toc hrefs are relative page paths (for example `syntax/overview`),
    // while the router pathname may carry a language or base-path prefix
    // (for example `/en/syntax/overview`), so compare by suffix as well.
    return path === target || path.endsWith(`/${target}`);
}

function findTrail(
    items: BreadcrumbsTocItem[],
    pathname: string,
    trail: Breadcrumb[],
): Breadcrumb[] | null {
    for (const item of items) {
        const nextTrail: Breadcrumb[] = [...trail, {name: item.name, url: item.href}];

        if (item.href && hrefMatches(pathname, item.href)) {
            return nextTrail;
        }

        if (item.items?.length) {
            const found = findTrail(item.items, pathname, nextTrail);
            if (found) {
                return found;
            }
        }
    }

    return null;
}

export function getBreadcrumbs(
    toc: BreadcrumbsToc | undefined,
    pathname: string,
): Breadcrumb[] {
    if (!toc) {
        return [];
    }

    const rootTrail: Breadcrumb[] = toc.title ? [{name: toc.title, url: toc.href}] : [];
    const found = findTrail(toc.items ?? [], pathname, rootTrail);

    if (found) {
        return found;
    }

    // The current page is the table of contents root itself.
    if (toc.href && hrefMatches(pathname, toc.href)) {
        return rootTrail;
    }

    return [];
}
