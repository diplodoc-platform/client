import type {LinkHTMLAttributes, MetaHTMLAttributes, ReactNode} from 'react';

import cx from 'clsx';

import {ArticleSettingsContext, useReadingLayout} from '@/client/shared/reading-layout';

import type {ApplicationDocumentProps} from './application-document';

export interface StandardDocumentOptions {
    lang: string;
    direction?: 'ltr' | 'rtl';
    baseHref: string;
    /** Static documents let the browser restore page history and the article reveal anchors. */
    scrollRestoration?: 'browser' | 'router';
    htmlAttributes?: Record<`data-${string}`, string>;
    contentSecurityPolicies?: readonly string[];
    extraMeta?: readonly Pick<
        MetaHTMLAttributes<HTMLMetaElement>,
        'name' | 'property' | 'httpEquiv' | 'content'
    >[];
    extraLinks?: readonly Pick<LinkHTMLAttributes<HTMLLinkElement>, 'rel' | 'href' | 'type'>[];
    /** Host resources such as project styles that must follow the runtime manifest. */
    resources?: ReactNode;
}

// Repeated metadata is valid. Number only identical entries so inserting a
// different tag does not replace the remaining links and policies.
function renderTags<T>(tags: readonly T[] | undefined, render: (tag: T, key: string) => ReactNode) {
    const occurrences = new Map<string, number>();

    return tags?.map((tag) => {
        const identity = JSON.stringify(tag);
        const count = occurrences.get(identity) ?? 0;
        occurrences.set(identity, count + 1);

        return render(tag, identity + ':' + count);
    });
}

/** The host supplies the policies and base URL. They must precede all resource URLs. */
export function StandardDocument(
    props: ApplicationDocumentProps &
        StandardDocumentOptions & {
            bodyClassName?: string;
            /** Share the initial width and subsequent changes between the article and body styles. */
            initialWide?: boolean;
        },
) {
    const {Html, Head, Body, children, lang, direction, htmlAttributes, resources} = props;
    const {contentSecurityPolicies, baseHref, extraMeta, extraLinks} = props;
    const layout = useReadingLayout(props.initialWide ?? false);
    const shared = props.initialWide !== undefined;
    const bodyClassName = cx(
        props.bodyClassName,
        shared && layout[0].wide && 'dc-root_wide-format',
    );

    const beforeResources = (
        <>
            {renderTags(contentSecurityPolicies, (policy, key) => (
                <meta key={key} httpEquiv="Content-Security-Policy" content={policy} />
            ))}
            <base href={baseHref} />
            {renderTags(extraMeta, (meta, key) => (
                <meta key={key} {...meta} />
            ))}
            {renderTags(extraLinks, (link, key) => (
                <link key={key} {...link} />
            ))}
        </>
    );

    return (
        <Html lang={lang} dir={direction} {...htmlAttributes}>
            <Head beforeResources={beforeResources}>{resources}</Head>
            <Body className={bodyClassName} scrollRestoration={props.scrollRestoration}>
                {shared ? (
                    <ArticleSettingsContext.Provider value={layout}>
                        {children}
                    </ArticleSettingsContext.Provider>
                ) : (
                    children
                )}
            </Body>
        </Html>
    );
}
