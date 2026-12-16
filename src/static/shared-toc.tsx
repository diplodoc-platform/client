import {createHash} from 'node:crypto';
import {renderToStaticMarkup} from 'react-dom/server';

import type {TocItem} from '../client/ui';
import {isWebUrl} from '../client/shared/web-url';
import {articleNavigation} from './article';
import type {StaticArticleSource, StaticDocumentOptions, StaticRenderInput} from './types';

type Tree = NonNullable<StaticArticleSource['toc']>;
type PageLanguage = Pick<StaticDocumentOptions, 'lang' | 'direction'>;
export type WriteStaticAsset = (path: string, content: string) => Promise<void>;

// Keep small publications self-contained. Large trees otherwise cost O(pages * links).
const inlineLimit = 128;

function outline(items: readonly TocItem[]) {
    return (
        <ul>
            {items.map(({id, href, text, items: children}) => (
                <li key={id}>
                    {isWebUrl(href) ? <a href={href}>{text || href}</a> : text}
                    {children?.length ? outline(children) : null}
                </li>
            ))}
        </ul>
    );
}

function contents(
    items: readonly TocItem[],
    {lang, direction}: PageLanguage,
    styles: readonly string[],
) {
    const title = lang === 'ru' ? 'Оглавление' : 'Table of contents';
    return (
        '<!DOCTYPE html>' +
        renderToStaticMarkup(
            <html lang={lang} dir={direction}>
                <head>
                    <meta charSet="utf-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1" />
                    <meta name="robots" content="noindex" />
                    <base href="../" />
                    <title>{title}</title>
                    {styles.map((href) => (
                        <link key={href} rel="stylesheet" href={href} />
                    ))}
                </head>
                <body className="dc-static-contents">
                    <h1>{title}</h1>
                    <nav aria-label={title}>{outline(items)}</nav>
                </body>
            </html>,
        )
    );
}

function indexTree(tree: Tree) {
    const links: TocItem[] = [];
    const active = new Map<string, number>();
    const parents = new Map<TocItem, TocItem>();
    let count = 0;

    function visit(items: readonly TocItem[], parent?: TocItem) {
        for (const item of items) {
            // Publishers may assign fresh UUIDs to the same tree in every worker.
            item.id = String(++count);
            if (parent) parents.set(item, parent);

            const {href, external} = item;
            if (href && !/^[#?]/u.test(href)) {
                if (!external && !href.includes('#')) {
                    active.set(href.split('?', 1)[0], links.length);
                }

                links.push(item);
            }

            if (item.items) visit(item.items, item);
        }
    }

    const {items} = articleNavigation({toc: tree, path: ''});
    visit(items);
    if (count <= inlineLimit) return undefined;

    function preview(path: string) {
        const index = active.get(path);
        const current = index === undefined ? undefined : links.at(index);
        if (index === undefined || !current) {
            return {items: links.slice(0, 3).map(({items: _children, ...item}) => item)};
        }

        // Include the ancestors of both neighbours as well as the current article.
        // Rebuild only those paths. Never clone or prune the full tree per page.
        const roots: TocItem[] = [];
        const copies = new Map<TocItem, TocItem>();

        function include(item: TocItem) {
            const existing = copies.get(item);
            if (existing) return existing;

            const parent = parents.get(item);
            const {items: _children, ...link} = item;
            const copy: TocItem = link;
            copies.set(item, copy);

            if (parent) {
                const branch = include(parent);
                branch.items = [...(branch.items ?? []), copy];
            } else {
                roots.push(copy);
            }
            return copy;
        }

        function neighbour(start: number, step: number) {
            for (let i = start + step; i >= 0 && i < links.length; i += step) {
                const item = links.at(i);
                if (!item) break;
                if (item.external || item.href?.split(/[?#]/u, 1)[0] !== path) {
                    include(item);
                    break;
                }
            }
        }

        neighbour(index, -1);
        include(current);
        neighbour(index, 1);
        return {items: roots, activeItemId: current.id};
    }
    return {items, preview, assets: new Map<string, Promise<string>>()};
}

export function createTocPublisher(write: WriteStaticAsset, styles: readonly string[]) {
    // The publisher owns the immutable input arrays for this render batch.
    const trees = new WeakMap<Tree, ReturnType<typeof indexTree>>();

    async function publish(items: readonly TocItem[], language: PageLanguage) {
        const html = contents(items, language, styles);
        const data = JSON.stringify(items);
        const key = createHash('sha256').update(html).update(data).digest('hex').slice(0, 24);
        const path = '_bundle/toc-' + key;
        await Promise.all([
            write(path + '.html', html),
            write(path + '.js', 'document.currentScript.diplodocToc = ' + data + ';'),
        ]);
        return path;
    }

    return async ({
        source,
        document,
        singlePage,
    }: Extract<StaticRenderInput, {source: StaticArticleSource}>) => {
        const {toc, path, structuredPage} = source;
        if (!toc || source.showToc === false || singlePage || document.pdfPage) return undefined;
        if (structuredPage?.kind === 'constructor' && structuredPage.fullScreen) return undefined;

        const language = document;
        if (!trees.has(toc)) trees.set(toc, indexTree(toc));
        const tree = trees.get(toc);
        if (!tree) return undefined;

        const files = tree.assets;
        const key = language.lang + '/' + language.direction;
        const pending = files.get(key) ?? publish(tree.items, language);
        files.set(key, pending);
        const base = await pending.catch((error: unknown) => {
            if (files.get(key) === pending) files.delete(key);
            throw error;
        });
        return {
            navigation: {...tree.preview(path), overviewHref: base + '.html'},
            script: base + '.js',
        };
    };
}
