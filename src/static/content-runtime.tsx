import {PageConstructorRuntime} from '@diplodoc/page-constructor-extension/react';
import {Suspense, lazy, useEffect, useState} from 'react';
import {ErrorBoundary} from 'react-error-boundary';

const OpenApiSandbox = lazy(async () => {
    const {Runtime} = await import('@diplodoc/openapi-extension/runtime');
    return {default: Runtime};
});

export function StaticContentRuntime({
    theme,
    pageConstructor,
}: {
    theme: string;
    pageConstructor?: boolean;
}) {
    const [sandbox, setSandbox] = useState(false);

    useEffect(() => {
        // A static document owns a single article for its entire lifetime.
        setSandbox(Boolean(document.querySelector('.yfm-openapi-sandbox-js[data-props]')));
    }, []);

    return (
        <>
            {pageConstructor && <PageConstructorRuntime theme={theme} />}
            {sandbox && (
                <ErrorBoundary fallback={null}>
                    <Suspense fallback={null}>
                        <OpenApiSandbox />
                    </Suspense>
                </ErrorBoundary>
            )}
        </>
    );
}
