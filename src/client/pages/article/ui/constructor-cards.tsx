import {useId} from 'react';
import {
    BasicCard,
    type BasicCardProps,
    DefaultEventNames,
    ImageCard,
    type ImageCardProps,
    useAnalytics,
} from '@gravity-ui/page-constructor';

function hasLink(html?: string) {
    return typeof html === 'string' && /<a[\s>]/iu.test(html);
}

type ArticleCardProps =
    | {kind: 'basic'; data: BasicCardProps}
    | {kind: 'image'; data: ImageCardProps};

function ArticleCard({kind, data: props}: ArticleCardProps) {
    const {url, title, text, buttons, links, additionalInfo, urlTitle, target} = props;
    const label = useId();
    const track = useAnalytics(DefaultEventNames.CardBase, url);
    const nested =
        buttons?.length ||
        links?.length ||
        hasLink(text) ||
        hasLink(additionalInfo) ||
        props.list?.some((item) => hasLink(item.title) || hasLink(item.text)) ||
        (typeof title === 'string' ? hasLink(title) : title?.url || hasLink(title?.text));

    const card =
        kind === 'basic' ? (
            <BasicCard {...props} url={nested ? '' : props.url} />
        ) : (
            <ImageCard {...props} url={nested ? '' : props.url} />
        );

    if (!url || !nested) return card;

    // Browsers split nested anchors while parsing SSR. Keep the card destination
    // and its own actions as separate, independently focusable links.
    return (
        <div className="dc-constructor-card">
            <a
                href={url}
                target={target}
                rel={target === '_blank' ? 'noopener noreferrer' : undefined}
                title={urlTitle}
                aria-labelledby={label}
                onClick={() => track(props.analyticsEvents)}
            />
            <div id={label}>{card}</div>
        </div>
    );
}

export const constructorCards = {
    subBlocks: {
        'basic-card': (data: BasicCardProps) => <ArticleCard kind="basic" data={data} />,
        'image-card': (data: ImageCardProps) => <ArticleCard kind="image" data={data} />,
    },
};
