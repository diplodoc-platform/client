import {useId} from 'react';
import {
    BasicCard,
    type BasicCardProps,
    DefaultEventNames,
    useAnalytics,
} from '@gravity-ui/page-constructor';

function hasLink(html?: string) {
    return typeof html === 'string' && /<a[\s>]/iu.test(html);
}

function ArticleCard(props: BasicCardProps) {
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

    if (!url || !nested) return <BasicCard {...props} />;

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
            <div id={label}>
                <BasicCard {...props} url="" />
            </div>
        </div>
    );
}

export const constructorCards = {subBlocks: {'basic-card': ArticleCard}};
