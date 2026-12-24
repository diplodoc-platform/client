export interface SearchParams {
    query: string;
    page: number;
    tags: string[];
    group: string;
}

// Split before decoding so a comma inside a tag can round-trip independently.
export function readSearchParams(search: string): SearchParams {
    const params = new URLSearchParams(search);
    const page = Number(params.get('page'));
    const rawTags = /(?:^|[?&])tags=([^&]*)/u.exec(search)?.[1] ?? '';
    const tags = rawTags.split(',').map((raw) => {
        const value = new URLSearchParams('tag=' + raw).get('tag') ?? '';
        return Array.from(value.trim().toLowerCase()).slice(0, 32).join('');
    });

    return {
        group: params.get('searchGroup') ?? '',
        query: params.get('query') ?? '',
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
        tags: [...new Set(tags.filter((tag) => tag && !tag.startsWith('_')))],
    };
}

export function searchLink(path: string, query: string, page = 1, tags: string[] = [], group = '') {
    const params: string[] = [];
    if (query) params.push('query=' + encodeURIComponent(query));
    if (tags.length) params.push('tags=' + tags.map(encodeURIComponent).join(','));
    if (group) params.push('searchGroup=' + encodeURIComponent(group));
    if (page > 1) params.push('page=' + page);

    return params.length ? path + '?' + params.join('&') : path;
}
