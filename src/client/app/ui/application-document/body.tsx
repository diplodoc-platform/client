import '../../../styles.css';

import type {ComponentPropsWithoutRef, FC} from 'react';

import cx from 'clsx';

import {ErrorBoundary} from '@/client/shared/libs/error-boundary';
import {ScrollRestoration} from '@/client/shared/libs/router';
import {getRootClassName, useThemeValue} from '@/client/shared/uikit';

import {useApplicationDocument} from '@/client/shared/libs/application-document';
import {BodyErrorFallback} from './body-error-fallback';

export interface BodyProps extends ComponentPropsWithoutRef<'body'> {}

export const Body: FC<BodyProps> = (props) => {
    const {className, children, ...otherProps} = props;
    const theme = useThemeValue();
    const {manifest, nonce} = useApplicationDocument();

    return (
        <body className={cx(getRootClassName(theme), className)} {...otherProps}>
            <ErrorBoundary FallbackComponent={BodyErrorFallback}>{children}</ErrorBoundary>

            <ScrollRestoration nonce={nonce} />
            {manifest?.bodyScripts.map((script, index) => (
                <script key={index} {...script} />
            ))}
        </body>
    );
};
