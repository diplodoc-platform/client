import type {LinkHTMLAttributes, MetaHTMLAttributes, ReactNode} from 'react';

import type {ApplicationDocumentProps} from './application-document';

export interface StandardDocumentOptions {
    lang: string;
    direction?: 'ltr' | 'rtl';
    baseHref: string;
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

/** The host supplies the policies and base URL. They must precede all resource URLs. */
export function StandardDocument(props: ApplicationDocumentProps & StandardDocumentOptions) {
    const {Html, Head, Body, children, lang, direction, htmlAttributes, resources} = props;
    const {contentSecurityPolicies, baseHref, extraMeta, extraLinks} = props;
    const beforeResources = (
        <>
            {contentSecurityPolicies?.map((policy, index) => (
                <meta key={index} httpEquiv="Content-Security-Policy" content={policy} />
            ))}
            <base href={baseHref} />
            {extraMeta?.map((meta, index) => (
                <meta key={index} {...meta} />
            ))}
            {extraLinks?.map((link, index) => (
                <link key={index} {...link} />
            ))}
        </>
    );

    return (
        <Html lang={lang} dir={direction} {...htmlAttributes}>
            <Head beforeResources={beforeResources}>{resources}</Head>
            <Body>{children}</Body>
        </Html>
    );
}
