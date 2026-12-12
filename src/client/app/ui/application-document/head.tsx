import type {ComponentPropsWithoutRef, FC, ReactNode} from 'react';

import {useApplicationDocument} from '@/client/shared/libs/application-document';

export interface HeadProps extends ComponentPropsWithoutRef<'head'> {
    beforeResources?: ReactNode;
}

export function HeadMetadata() {
    const {metadata} = useApplicationDocument();

    return <>{metadata}</>;
}

export const Head: FC<HeadProps> = (props) => {
    const {children, beforeResources, ...otherProps} = props;
    const {manifest} = useApplicationDocument();

    return (
        <head {...otherProps}>
            <meta charSet="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            {beforeResources}
            {manifest?.preload.map((link, index) => (
                <link key={index} {...link} />
            ))}
            {manifest?.styles.map((link, index) => (
                <link key={index} {...link} />
            ))}
            {manifest?.headScripts.map((script, index) => (
                <script key={index} {...script} />
            ))}
            {children}
            <HeadMetadata />
        </head>
    );
};
