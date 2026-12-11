import {type FC, type ReactNode, useMemo} from 'react';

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
    HeadMetadata,
    Html,
} from '../application-document';
import {CoreProviders, RootProvider} from '../root-provider';

export interface RootProps {
    manifest?: Manifest;
    metadata?: ReactNode;
    nonce?: string;
    scope: ApplicationScope;
}

export const Root: FC<RootProps> = (props) => {
    const {manifest, metadata, nonce, scope} = props;
    const ResolvedApplicationDocument = resolveApplicationDocument(scope, ApplicationDocument);
    const ResolvedRootProvider = resolveRootProvider(scope, RootProvider);

    const applicationDocumentContextValue = useMemo(() => {
        return {manifest, metadata, nonce};
    }, [manifest, metadata, nonce]);

    return (
        <ErrorBoundary FallbackComponent={FatalErrorComponent}>
            <ResolvedRootProvider CoreProvider={CoreProviders} scope={scope}>
                <ApplicationDocumentProvider value={applicationDocumentContextValue}>
                    <ResolvedApplicationDocument
                        Body={Body}
                        Head={Head}
                        Html={Html}
                        HeadMetadata={HeadMetadata}
                    >
                        <RouteOutlet />
                    </ResolvedApplicationDocument>
                </ApplicationDocumentProvider>
            </ResolvedRootProvider>
        </ErrorBoundary>
    );
};
