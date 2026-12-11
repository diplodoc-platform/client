import type {ArticleMetadata} from '../model/types';

export function readArticlePageMetadata(page: unknown): ArticleMetadata | undefined {
    if (!page || typeof page !== 'object' || !('article' in page)) return undefined;

    const article = page.article;
    if (
        !article ||
        typeof article !== 'object' ||
        !('id' in article) ||
        typeof article.id !== 'string' ||
        !('html' in article) ||
        typeof article.html !== 'string' ||
        !('metadata' in article)
    ) {
        return undefined;
    }

    const metadata = article.metadata;
    if (
        metadata &&
        typeof metadata === 'object' &&
        'title' in metadata &&
        typeof metadata.title === 'string'
    ) {
        return metadata as ArticleMetadata;
    }

    return undefined;
}
