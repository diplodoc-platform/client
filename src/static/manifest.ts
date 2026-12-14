import type {Manifest} from '../client';

type PageKind = 'article' | 'leading' | 'constructor';

/** File names are relative to the published browser bundle. */
export interface StaticManifest {
    readonly entry: string;
    readonly css: readonly string[];
    readonly async: readonly string[];
    readonly styles: Readonly<Record<PageKind, readonly string[]>>;
}

export function createStaticManifests(bundle: StaticManifest, base: string) {
    const prefix = base && !base.endsWith('/') ? base + '/' : base;

    function page(styles: readonly string[]): Manifest {
        return {
            styles: styles.map((file) => ({rel: 'stylesheet', href: prefix + file})),
            // Relative modulepreloads can be hoisted above <base> in nested publications.
            preload: [],
            headScripts: [],
            bodyScripts: [{type: 'module', src: prefix + bundle.entry}],
        };
    }

    return {
        article: page(bundle.styles.article),
        leading: page(bundle.styles.leading),
        constructor: page(bundle.styles.constructor),
    };
}
