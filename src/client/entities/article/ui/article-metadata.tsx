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
            {metadata.openGraph && <OpenGraphTags graph={metadata.openGraph} />}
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

function OpenGraphTags({graph}: {graph: NonNullable<Metadata['openGraph']>}) {
    return (
        <>
            {graph.type && <meta property="og:type" content={graph.type} />}
            {graph.url && <meta property="og:url" content={graph.url} />}
            {graph.locale && <meta property="og:locale" content={graph.locale} />}
            {graph.title && <meta property="og:title" content={graph.title} />}
            {graph.description && <meta property="og:description" content={graph.description} />}
            {graph.image && <meta property="og:image" content={graph.image} />}
        </>
    );
}
