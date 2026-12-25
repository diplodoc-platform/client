import type {ArticleOpenGraph} from './types';

const openGraphFields = new Map<string, keyof ArticleOpenGraph>([
    ['og:title', 'title'],
    ['og:description', 'description'],
    ['og:image', 'image'],
]);

export function isArticleOpenGraphProperty(property: string): boolean {
    return openGraphFields.has(property);
}

export function readArticleOpenGraph(
    metadata: unknown,
    plainText: (value: string) => string,
): ArticleOpenGraph | undefined {
    if (!Array.isArray(metadata)) return undefined;

    const values = new Map<keyof ArticleOpenGraph, string>();
    for (const entry of metadata as unknown[]) {
        if (
            !entry ||
            typeof entry !== 'object' ||
            !('property' in entry) ||
            typeof entry.property !== 'string' ||
            !('content' in entry) ||
            typeof entry.content !== 'string'
        ) {
            continue;
        }

        const field = openGraphFields.get(entry.property);
        if (!field) continue;

        const content = field === 'image' ? entry.content : plainText(entry.content);
        if (content.trim()) {
            values.set(field, content);
        } else {
            values.delete(field);
        }
    }

    return values.size ? Object.fromEntries(values) : undefined;
}
