import type {StaticManifest} from '../src/static/manifest';

interface PageStyleChunk {
    readonly isEntry?: boolean;
    readonly assets?: readonly string[];
    readonly file: string;
    readonly name?: string;
    readonly css?: readonly string[];
    readonly imports?: readonly string[];
    readonly dynamicImports?: readonly string[];
}

type PageKind = 'leading' | 'constructor';

// Preserve the entry cascade, then lazy article features, then the selected page renderer.
function collectPageStyles(
    files: ReadonlyMap<string, PageStyleChunk | undefined>,
    entryKey: string,
    pageKind?: PageKind,
): string[] {
    const styles = new Set<string>();
    const visited = new Set<string>();
    const selectedRoots = new Set<string>();
    const aggregate = files.get('style.css');
    if (aggregate) {
        styles.add(aggregate.file);
    }

    function collectRoots(roots: string[], includeSelected: boolean) {
        function visit(key: string) {
            const chunk = files.get(key);
            if (!chunk || visited.has(key)) {
                return;
            }

            // Mermaid creates the diagram after hydration. Its dynamic entry loads its own CSS.
            if (chunk.name === 'render-mermaid') {
                return;
            }

            if (chunk.name === 'leading-content' || chunk.name === 'constructor-content') {
                if (chunk.name !== `${pageKind}-content`) {
                    return;
                }
                if (!includeSelected) {
                    selectedRoots.add(key);
                    return;
                }
            }

            visited.add(key);
            for (const dependency of chunk.imports ?? []) {
                visit(dependency);
            }
            for (const css of chunk.css ?? []) {
                styles.add(css);
            }

            // Dynamic roots load after the static import graph, including the entry's own CSS.
            roots.push(...(chunk.dynamicImports ?? []));
        }

        for (const root of roots) {
            visit(root);
        }
    }

    collectRoots([entryKey], false);
    collectRoots([...selectedRoots], true);

    return [...styles];
}

type Graph = Readonly<Record<string, PageStyleChunk | undefined>>;

export function createStaticManifest(
    graph: Graph,
    local?: {loader: string; client: string; mermaid: string; theme: string},
): StaticManifest {
    const chunks = new Map(Object.entries(graph));
    const entry = [...chunks].find(([, chunk]) => chunk?.isEntry && chunk.file.endsWith('.js'));
    if (!entry?.[1]) {
        throw new Error('Static browser manifest has no entry');
    }

    const [key, {file, css = []}] = entry;
    if (!css.length) {
        throw new Error('Static browser manifest has no stylesheet');
    }

    const deferred = new Set<string>(Object.values(local ?? {}));
    for (const chunk of chunks.values()) {
        if (chunk) {
            for (const asset of [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])]) {
                deferred.add(asset);
            }
        }
    }

    for (const asset of deferred) {
        if (!/^[\w.-]+$/u.test(asset) || asset === '..' || asset === '.') {
            throw new Error('Invalid browser asset path');
        }
    }

    deferred.delete(file);
    for (const style of css) {
        deferred.delete(style);
    }

    return {
        entry: file,
        ...(local && {loader: local.loader, theme: local.theme}),
        css,
        async: [...deferred],
        styles: {
            article: collectPageStyles(chunks, key),
            leading: collectPageStyles(chunks, key, 'leading'),
            constructor: collectPageStyles(chunks, key, 'constructor'),
        },
    };
}

export function diagramStyle(graph: Graph) {
    const style = Object.values(graph).find((chunk) => chunk?.name === 'render-mermaid')?.css?.[0];
    if (!style) throw new Error('Missing Mermaid stylesheet');
    return style;
}

// Bundled into external classic scripts. Resolve siblings against the executing
// script, independently of document depth and the publisher's <base>.
function currentScript() {
    const script = document.currentScript;
    if (!(script instanceof HTMLScriptElement)) throw new Error('Missing static client script');
    return script;
}

function classicScript(parent: HTMLScriptElement, file: string) {
    const script = document.createElement('script');
    script.src = new URL(file, parent.src).href;
    if (parent.nonce) script.nonce = parent.nonce;
    return script;
}

export function loadBrowserClient(client: string, entry: string) {
    const local = location.protocol === 'file:';
    const script = classicScript(currentScript(), local ? client : entry);
    if (!local) script.type = 'module';

    // A module script delays window.load until the article handlers are bound.
    // import() lets the first keyboard interaction race the download instead.
    document.head.appendChild(script);
    // Keep the original loader as the only script in the hydrated document.
    // The local entry needs document.currentScript and removes itself on execution.
    if (!local) script.remove();
}

export function localDiagrams(runtime: string, stylesheet: string) {
    const client = currentScript();
    // Only the original loader belongs to the document being hydrated.
    client.remove();
    let ready: Promise<void> | undefined;
    return () => {
        ready ??= new Promise<void>((resolve, reject) => {
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = new URL(stylesheet, client.src).href;
            const script = classicScript(client, runtime);
            script.onload = () => resolve();
            script.onerror = reject;
            document.head.append(link, script);
        });
        return ready;
    };
}
