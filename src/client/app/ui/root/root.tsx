import {type FC, useMemo} from 'react';

import {
    type ApplicationScope,
    resolveApplicationDocument,
    resolveRootProvider,
} from '@/client/app/lib/application';
import {ErrorBoundary, FatalErrorComponent} from '@/client/shared/libs/error-boundary';
import {RouteOutlet} from '@/client/shared/libs/router';
import type {Manifest} from '@/client/shared/types';

import {
    ApplicationDocument,
    ApplicationDocumentProvider,
    Body,
    Head,
    Html,
} from '../application-document';
import {CoreProviders, RootProvider} from '../root-provider';

export interface RootProps {
    manifest?: Manifest;
    nonce?: string;
    scope: ApplicationScope;
}

export const Root: FC<RootProps> = (props) => {
    const {manifest, nonce, scope} = props;
    const ResolvedApplicationDocument = resolveApplicationDocument(scope, ApplicationDocument);
    const ResolvedRootProvider = resolveRootProvider(scope, RootProvider);

    const applicationDocumentContextValue = useMemo(() => {
        return {manifest, nonce};
    }, [manifest, nonce]);

    return (
        <ErrorBoundary FallbackComponent={FatalErrorComponent}>
            <ResolvedRootProvider CoreProvider={CoreProviders} scope={scope}>
                <ApplicationDocumentProvider value={applicationDocumentContextValue}>
                    <ResolvedApplicationDocument Body={Body} Head={Head} Html={Html}>
                        <RouteOutlet />
                    </ResolvedApplicationDocument>
                </ApplicationDocumentProvider>
            </ResolvedRootProvider>
        </ErrorBoundary>
    );
};
