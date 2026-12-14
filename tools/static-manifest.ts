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

export function createStaticManifest(graph: Graph): StaticManifest {
    const chunks = new Map(Object.entries(graph));
    const entry = [...chunks].find(([, chunk]) => chunk?.isEntry && chunk.file.endsWith('.js'));
    if (!entry?.[1]) {
        throw new Error('Static browser manifest has no entry');
    }

    const [key, {file, css = []}] = entry;
    if (!css.length) {
        throw new Error('Static browser manifest has no stylesheet');
    }

    const deferred = new Set<string>();
    for (const chunk of chunks.values()) {
        if (chunk) {
            for (const asset of [chunk.file, ...(chunk.css ?? []), ...(chunk.assets ?? [])]) {
                if (!/^[\w.-]+$/u.test(asset) || asset === '..' || asset === '.') {
                    throw new Error('Invalid browser asset path');
                }
                deferred.add(asset);
            }
        }
    }

    deferred.delete(file);
    for (const style of css) {
        deferred.delete(style);
    }

    return {
        entry: file,
        css,
        async: [...deferred],
        styles: {
            article: collectPageStyles(chunks, key),
            leading: collectPageStyles(chunks, key, 'leading'),
            constructor: collectPageStyles(chunks, key, 'constructor'),
        },
    };
}
