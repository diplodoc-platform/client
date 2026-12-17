import {type DefaultTreeAdapterMap, parseFragment} from 'parse5';

import {readHashId} from '../client/entities/article';
import {
    isArticleOpenGraphProperty,
    readArticleOpenGraph,
} from '../client/entities/article/model/open-graph';
import type {ArticleHeading, ArticlePageData, TocItem} from '../client/ui';

import {qualifyFragmentLinks} from './fragment-links';
import type {StaticArticleSource, StaticDocumentOptions} from './types';

function plainText(html: string): string {
    // A large TOC is rendered on every page. Only parse labels that can contain
    // markup, character references or characters normalized by the HTML parser.
    if (!/[<&\r]/u.test(html) && !html.includes('\0')) {
        return html;
    }

    function visit(node: DefaultTreeAdapterMap['node']): string {
        if ('value' in node) return node.value;
        return 'childNodes' in node ? node.childNodes.map(visit).join('') : '';
    }

    return visit(parseFragment(html));
}

function escapeText(text: string): string {
    return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function articleHeadings({headings, path}: StaticArticleSource): ArticleHeading[] {
    const result: ArticleHeading[] = [];

    function visit(items: StaticArticleSource['headings']) {
        for (const {title, level, href, items: children} of items ?? []) {
            if (!Number.isInteger(level) || level < 1 || level > 6) {
                throw new Error(`Invalid heading level in ${path}`);
            }

            const hash = href.indexOf('#');
            if (hash < 0 || hash === href.length - 1) {
                throw new Error(`Heading has no fragment in ${path}`);
            }

            result.push({
                id: readHashId(href.slice(hash)) ?? href.slice(hash + 1),
                text: plainText(title),
                href: hash === 0 ? path + href : href,
                level: level as ArticleHeading['level'],
            });
            visit(children);
        }
    }

    visit(headings);
    return result;
}

export function articleNavigation({
    toc,
    path,
}: Pick<StaticArticleSource, 'toc' | 'path'>): ArticlePageData['navigation'] {
    let activeItemId: string | undefined;

    function visibleItems(items: StaticArticleSource['toc']): TocItem[] {
        return (items ?? [])
            .filter((item) => !item.hidden)
            .map(({id, name, href, expanded, items: children}) => {
                const external = href && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(href);
                if (href && !external && !href.includes('#') && href.split('?', 1)[0] === path) {
                    activeItemId = id;
                }

                return {
                    id,
                    text: plainText(name),
                    ...(href !== undefined && {href}),
                    ...(external && {external: true}),
                    ...(expanded && {expanded: true}),
                    ...(children && {items: visibleItems(children)}),
                };
            });
    }

    const items = visibleItems(toc);
    return {items, ...(activeItemId !== undefined && {activeItemId})};
}

const articleNames = ['description', 'keywords', 'robots'] as const;
const managedNames = new Set<string>([...articleNames, 'viewport']);

function articleMetadata(
    metadata: StaticArticleSource['metadata'],
    documentMeta: StaticDocumentOptions['extraMeta'],
) {
    const {noIndex, canonical, alternates, tags} = metadata;
    const meta = [...(metadata.meta ?? []), ...(documentMeta ?? [])].map(
        ({name, property, content}) => ({
            name: name?.toLowerCase(),
            property: property?.toLowerCase(),
            content,
        }),
    );
    const named = new Map<(typeof articleNames)[number], string>();

    for (const name of articleNames) {
        const match = meta.find((item) => item.name === name && typeof item.content === 'string');
        if (match?.content !== undefined) named.set(name, match.content);
    }

    if (noIndex) named.set('robots', 'noindex');

    const openGraph = readArticleOpenGraph(meta, plainText);

    return {
        title: plainText(metadata.title),
        ...(canonical !== undefined && {canonical}),
        ...(alternates && {
            alternates: alternates.map(({href, hrefLang, type, title}) => ({
                href,
                ...(hrefLang !== undefined && {hrefLang}),
                ...(type !== undefined && {type}),
                ...(title !== undefined && {title}),
            })),
        }),
        ...Object.fromEntries(named),
        ...(openGraph && {openGraph}),
        ...(tags && {tags}),
    };
}

export function prepareStaticArticle(
    source: StaticArticleSource,
    documentMeta?: StaticDocumentOptions['extraMeta'],
): ArticlePageData {
    const {path, structuredPage, headingHtml, markdownHref, stage, metadata} = source;
    const leadingTitle = structuredPage?.kind === 'leading' && structuredPage.data.title;
    const title = plainText(leadingTitle || source.title || '');
    const heading = headingHtml ?? escapeText(title);

    return {
        ...(structuredPage && {structuredPage}),
        article: {
            id: path,
            title,
            ...(heading && !structuredPage && {headingHtml: qualifyFragmentLinks(heading, path)}),
            html: structuredPage ? '' : qualifyFragmentLinks(source.html, path),
            headings: articleHeadings(source),
            galleryEnabled: source.galleryEnabled ?? true,
            ...(stage !== undefined && {stage}),
            metadata: articleMetadata(metadata, documentMeta),
            ...(markdownHref && {markdownHref}),
        },
        navigation: source.showToc === false ? {items: []} : articleNavigation(source),
    };
}

/** Only article fields reach the reader model. Other public tags stay in the document. */
export function prepareArticleDocument(
    source: StaticArticleSource,
    tags: StaticDocumentOptions['extraMeta'],
) {
    const data = prepareStaticArticle(source, tags);
    const extraMeta = tags?.filter(({name, property, content}) => {
        const key = property?.toLowerCase() ?? '';
        if (managedNames.has(name?.toLowerCase() ?? '') || isArticleOpenGraphProperty(key)) {
            return false;
        }

        return !(
            key === 'article:tag' &&
            content !== undefined &&
            source.metadata.tags?.includes(content)
        );
    });

    return {data, extraMeta};
}
