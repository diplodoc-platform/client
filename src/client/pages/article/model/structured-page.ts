import type {BlockType, SubBlockType} from '@gravity-ui/page-constructor';

import type {ArticleGalleryLoader, ArticleLinkHandler} from '@/client/entities/article';

interface LeadingLink {
    title: string;
    description?: string;
    href?: string;
    target?: string;
    imgSrc?: string;
    links?: LeadingLink[];
}

interface LeadingData {
    title: string;
    description?: string | string[];
    links: LeadingLink[];
}

interface ConstructorData {
    blocks: (Record<string, unknown> & {type: string})[];
    animated?: boolean;
    background?: Record<string, unknown>;
}

export type StructuredPage =
    | {kind: 'leading'; data: LeadingData}
    | {kind: 'constructor'; data: ConstructorData; fullScreen?: boolean};

export interface StructuredPageContentProps {
    page: StructuredPage;
    articleId: string;
    pathname: string;
    onLinkClick?: ArticleLinkHandler;
    loadGallery?: ArticleGalleryLoader;
}

// Keep the data adapter usable by Node and by hosts without optional rendering peers.
// The exhaustive keys follow the public Page Constructor enums. A map needs a host API key,
// and the upstream registry has no standalone component for "card" or "hubspot-form".
const renderableItems = {
    'banner-block': true,
    'card-layout-block': true,
    'companies-block': true,
    'content-layout-block': true,
    'extended-features-block': true,
    'filter-block': true,
    'foldable-list-block': true,
    'footer-block': true,
    'form-block': true,
    'header-block': true,
    'header-slider-block': true,
    'hero-block': true,
    'icons-block': true,
    'info-block': true,
    'map-block': false,
    'media-block': true,
    'promo-features-block': true,
    'questions-block': true,
    'share-block': true,
    'slider-block': true,
    'slider-old-block': true,
    'strip-block': true,
    'table-block': true,
    'tabs-block': true,
    'background-card': true,
    'banner-card': true,
    'basic-card': true,
    card: false,
    content: true,
    divider: true,
    'hubspot-form': false,
    'image-card': true,
    'layout-item': true,
    'media-card': true,
    'price-card': true,
    quote: true,
} satisfies Record<BlockType | SubBlockType, boolean>;

const itemTypes = new Set(
    Object.entries(renderableItems)
        .filter(([, supported]) => supported)
        .map(([type]) => type),
);

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): value is string | undefined {
    return value === undefined || typeof value === 'string';
}

function readLinks(value: unknown): LeadingLink[] | undefined {
    if (!Array.isArray(value)) return undefined;

    const result: LeadingLink[] = [];
    for (const link of value) {
        if (!isRecord(link) || typeof link.title !== 'string') return undefined;

        const {title, description, href, target, imgSrc} = link;
        if (
            !optionalString(description) ||
            !optionalString(href) ||
            !optionalString(target) ||
            !optionalString(imgSrc)
        ) {
            return undefined;
        }

        const links = link.links === undefined ? undefined : readLinks(link.links);
        if (link.links !== undefined && !links) return undefined;

        const item: LeadingLink = {title};
        if (description !== undefined) item.description = description;
        if (href !== undefined) item.href = href;
        if (target !== undefined) item.target = target;
        if (imgSrc !== undefined) item.imgSrc = imgSrc;
        if (links !== undefined) item.links = links;

        result.push(item);
    }
    return result;
}

function isConstructorItem(value: unknown): value is ConstructorData['blocks'][number] {
    if (!isRecord(value) || typeof value.type !== 'string' || !itemTypes.has(value.type)) {
        return false;
    }

    if (value.loadable) return false;

    if (value.type === 'filter-block') {
        if (
            !Array.isArray(value.items) ||
            !value.items.every((item) => isRecord(item) && isConstructorItem(item.card))
        ) {
            return false;
        }
    }

    return (
        value.children === undefined ||
        (Array.isArray(value.children) && value.children.every(isConstructorItem))
    );
}

function readConstructorPage(value: Record<string, unknown>): StructuredPage | undefined {
    const {blocks, animated, background, fullScreen} = value;
    if (!Array.isArray(blocks) || !blocks.length || !blocks.every(isConstructorItem))
        return undefined;
    if (animated !== undefined && typeof animated !== 'boolean') return undefined;
    if (fullScreen !== undefined && typeof fullScreen !== 'boolean') return undefined;
    if (background !== undefined && !isRecord(background)) return undefined;

    const data: ConstructorData = {blocks};
    if (animated !== undefined) data.animated = animated;
    if (background !== undefined) data.background = background;

    return {kind: 'constructor', data, ...(fullScreen && {fullScreen})};
}

/** Accept only prepared public data. Hosts own transformation, sanitization and URL resolution. */
export function prepareStructuredPage(
    value: unknown,
    options?: {readonly allowFullScreen?: boolean},
): StructuredPage | undefined {
    if (!isRecord(value) || value.navigation || value.menu) return undefined;
    if (value.fullScreen && (!options?.allowFullScreen || !('blocks' in value))) return undefined;
    if ('blocks' in value) return readConstructorPage(value);

    const {title, description} = value;
    if (typeof title !== 'string') return undefined;
    if (
        !optionalString(description) &&
        !(Array.isArray(description) && description.every((item) => typeof item === 'string'))
    ) {
        return undefined;
    }

    const links = readLinks(value.links);
    if (!links) return undefined;

    // The static CLI adds an empty links array even to documents produced by custom plugins.
    if (
        !links.length &&
        Object.keys(value).some((key) => !['title', 'description', 'links', 'meta'].includes(key))
    ) {
        return undefined;
    }

    const data: LeadingData = {title, links};
    if (description !== undefined) data.description = description;

    return {kind: 'leading', data};
}
