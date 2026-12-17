import '../../../styles.css';

import {type ComponentPropsWithoutRef, type FC, useContext} from 'react';

import cx from 'clsx';

import {DocumentPostambleContext} from '@/client/shared/libs/document-postamble-context';
import {ErrorBoundary} from '@/client/shared/libs/error-boundary';
import {ScrollRestoration} from '@/client/shared/libs/router';
import {useReadingBodyTheme} from '@/client/shared/reading-theme';
import {getRootClassName, useThemeValue} from '@/client/shared/uikit';

import {useApplicationDocument} from '@/client/shared/libs/application-document';
import {BodyErrorFallback} from './body-error-fallback';

export interface BodyProps extends ComponentPropsWithoutRef<'body'> {
    scrollRestoration?: 'browser' | 'router';
}

export const Body: FC<BodyProps> = (props) => {
    const {className, children, scrollRestoration = 'router', ...otherProps} = props;
    const theme = useReadingBodyTheme(useThemeValue());
    const {manifest, nonce} = useApplicationDocument();
    const postambleId = useContext(DocumentPostambleContext);

    return (
        <body className={cx(getRootClassName(theme), className)} {...otherProps}>
            <ErrorBoundary FallbackComponent={BodyErrorFallback}>{children}</ErrorBoundary>

            {scrollRestoration === 'router' && <ScrollRestoration nonce={nonce} />}
            {manifest?.bodyScripts.map((script, index) => (
                <script key={index} {...script} />
            ))}
            {postambleId && <template id={postambleId} />}
        </body>
    );
};
