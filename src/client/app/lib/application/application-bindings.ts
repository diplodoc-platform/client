import type {ComponentType} from 'react';

import type {ApplicationDocumentProps} from '@/client/app/ui/application-document';
import type {RootProviderProps} from '@/client/app/ui/root-provider';
import {
    type ApplicationProvider,
    type ApplicationScope,
    createApplicationToken,
    provide,
} from './application-scope';

const applicationDocumentToken =
    createApplicationToken<ComponentType<ApplicationDocumentProps>>('application.document');
const rootProviderToken = createApplicationToken<ComponentType<RootProviderProps>>(
    'application.root-provider',
);

export function provideApplicationDocument(
    component: ComponentType<ApplicationDocumentProps>,
): ApplicationProvider {
    return provide(applicationDocumentToken, component);
}

export function provideRootProvider(
    component: ComponentType<RootProviderProps>,
): ApplicationProvider {
    return provide(rootProviderToken, component);
}

export function resolveApplicationDocument(
    scope: ApplicationScope,
    defaultComponent: ComponentType<ApplicationDocumentProps>,
): ComponentType<ApplicationDocumentProps> {
    return scope.get(applicationDocumentToken, defaultComponent);
}

export function resolveRootProvider(
    scope: ApplicationScope,
    defaultComponent: ComponentType<RootProviderProps>,
): ComponentType<RootProviderProps> {
    return scope.get(rootProviderToken, defaultComponent);
}
