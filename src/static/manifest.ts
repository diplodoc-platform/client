import type {Manifest} from '../client';
import type {StructuredPage} from '../client/ui';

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

type StaticScript = {
    readonly position: 'head' | 'beforeClient' | 'afterClient';
    readonly attrs?: Readonly<Record<string, string | undefined>>;
    readonly nonce?: string;
} & ({readonly src: string} | {readonly text: string});

/** Additional resources selected and authorized by the publisher. */
export interface StaticResources {
    readonly styles?: readonly string[];
    readonly scripts?: readonly StaticScript[];
    readonly searchScript?: string;
    readonly pageConstructorScript?: string;
}

export function resolveStaticManifest(
    manifests: ReturnType<typeof createStaticManifests>,
    structuredPage?: StructuredPage,
    resources: StaticResources = {},
): Manifest {
    const manifest = manifests[structuredPage?.kind ?? 'article'];
    const {styles = [], searchScript, pageConstructorScript, scripts = []} = resources;
    const head = [...manifest.headScripts];
    const beforeClient: Manifest['bodyScripts'] = [];
    const afterClient: Manifest['bodyScripts'] = [];

    if (searchScript) {
        head.unshift({src: searchScript});
    }
    if (pageConstructorScript) {
        afterClient.push({src: pageConstructorScript, defer: true});
    }

    for (const script of scripts) {
        const target = {head, beforeClient, afterClient}[script.position];

        target.push({
            ...script.attrs,
            nonce: script.nonce,
            ...('text' in script
                ? {
                      dangerouslySetInnerHTML: {
                          __html: script.text.replace(/<\/script/gi, String.raw`<\/script`),
                      },
                  }
                : {src: script.src}),
        });
    }

    return {
        ...manifest,
        styles: [...manifest.styles, ...styles.map((href) => ({rel: 'stylesheet', href}))],
        headScripts: head,
        bodyScripts: [...beforeClient, ...manifest.bodyScripts, ...afterClient],
    };
}
