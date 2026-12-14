import {type DefaultTreeAdapterMap, parseFragment} from 'parse5';

import {readHashId} from '../client/entities/article';
import {readArticleOpenGraph} from '../client/entities/article/model/open-graph';
import type {ArticleHeading, ArticlePageData, TocItem} from '../client/ui';

import {qualifyFragmentLinks} from './fragment-links';
import type {StaticArticleSource} from './types';

function plainText(html: string): string {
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
                href,
                level: level as ArticleHeading['level'],
            });
            visit(children);
        }
    }

    visit(headings);
    return result;
}

function articleNavigation({toc, path}: StaticArticleSource): ArticlePageData['navigation'] {
    let activeItemId: string | undefined;

    function visibleItems(items: StaticArticleSource['toc']): TocItem[] {
        return (items ?? [])
            .filter((item) => !item.hidden)
            .map(({id, name, href, items: children}) => {
                const external = href && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(href);
                if (href && !external && !href.includes('#') && href.split('?', 1)[0] === path) {
                    activeItemId = id;
                }

                return {
                    id,
                    text: plainText(name),
                    ...(href !== undefined && {href}),
                    ...(external && {external: true}),
                    ...(children && {items: visibleItems(children)}),
                };
            });
    }

    const items = visibleItems(toc);
    return {items, ...(activeItemId !== undefined && {activeItemId})};
}

function articleMetadata(metadata: StaticArticleSource['metadata']) {
    const {meta = [], noIndex, canonical, alternates, tags} = metadata;
    const content = (name: string) => meta.find((item) => item.name === name)?.content;
    const description = content('description');
    const keywords = content('keywords');
    const robots = noIndex ? 'noindex' : content('robots');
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
        ...(description !== undefined && {description}),
        ...(keywords !== undefined && {keywords}),
        ...(robots !== undefined && {robots}),
        ...(openGraph && {openGraph}),
        ...(tags && {tags}),
    };
}

export function prepareStaticArticle(source: StaticArticleSource): ArticlePageData {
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
            metadata: articleMetadata(metadata),
            ...(markdownHref && {markdownHref}),
        },
        navigation: source.showToc === false ? {items: []} : articleNavigation(source),
    };
}
