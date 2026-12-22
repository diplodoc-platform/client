import type {ArticleMetadata as Metadata} from '../model/types';

const reservedNames = new Set(['description', 'keywords', 'robots', 'viewport']);

export function ArticleMetadata({metadata}: {metadata: Metadata}) {
    return (
        <>
            <title>{metadata.title}</title>
            {metadata.description && <meta name="description" content={metadata.description} />}
            {metadata.keywords && <meta name="keywords" content={metadata.keywords} />}
            {metadata.robots && <meta name="robots" content={metadata.robots} />}
            {metadata.updatedAt && (
                <>
                    <meta httpEquiv="last-modified" content={metadata.updatedAt} />
                    <meta property="article:modified_time" content={metadata.updatedAt} />
                </>
            )}
            {metadata.namedMeta &&
                Object.entries(metadata.namedMeta).map(([name, content]) => {
                    if (!name.trim() || reservedNames.has(name.trim().toLowerCase())) return null;

                    return <meta key={name} name={name} content={content} />;
                })}
            {metadata.openGraph?.title && (
                <meta property="og:title" content={metadata.openGraph.title} />
            )}
            {metadata.openGraph?.description && (
                <meta property="og:description" content={metadata.openGraph.description} />
            )}
            {metadata.openGraph?.image && (
                <meta property="og:image" content={metadata.openGraph.image} />
            )}
            {metadata.tags?.map((tag) => (
                <meta key={tag} property="article:tag" content={tag} />
            ))}
            {metadata.canonical && <link rel="canonical" href={metadata.canonical} />}
            {metadata.alternates?.map((alternate) => (
                <link
                    key={`${alternate.hrefLang ?? ''}:${alternate.type ?? ''}:${alternate.href}`}
                    rel="alternate"
                    {...alternate}
                />
            ))}
        </>
    );
}
