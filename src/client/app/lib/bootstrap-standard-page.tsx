import type {ComponentType} from 'react';

import {preloadStructuredPage} from '@/client/pages/article/ui/structured-page-content';

import type {ApplicationDocumentProps} from '../ui/application-document';
import {
    StandardDocument,
    type StandardDocumentOptions,
} from '../ui/application-document/standard-document';
import {
    type StandardThemeOptions,
    createStandardRootProvider,
} from '../ui/root-provider/standard-root-provider';
import {StandardPage, type StandardPageProps} from '../ui/standard-page';
import {
    type ApplicationConfig,
    type BootstrapContext,
    bootstrapApplication,
    provideApplicationDocument,
    provideRootProvider,
} from './application';

export interface StandardPageOptions<Request> extends StandardPageProps<Request> {
    document: StandardDocumentOptions;
    theme: StandardThemeOptions;
}

/** Prepare the initial renderer for a standard article inside a custom host layout. */
export async function bootstrapStandardApplication<Result>(
    App: ComponentType,
    config: ApplicationConfig,
    context: BootstrapContext<Result>,
) {
    await preloadStructuredPage();
    return bootstrapApplication(App, config, context);
}

/** Compose a full document and its reader UI for this server or browser runtime. */
export function bootstrapStandardPage<Request, Result>(
    options: StandardPageOptions<Request>,
    context: BootstrapContext<Result>,
) {
    const {document, theme, ...page} = options;
    const lang = document.lang === 'ru' ? 'ru' : 'en';
    const labels =
        lang === 'ru' ? {tocLabel: 'Документация', miniTocLabel: 'Навигация по статье'} : {};

    function Application() {
        return <StandardPage {...labels} {...page} />;
    }

    function Document(props: Readonly<ApplicationDocumentProps>) {
        return <StandardDocument {...props} {...document} />;
    }

    const RootProvider = createStandardRootProvider({
        ...theme,
        lang,
        direction: document.direction,
    });

    return bootstrapStandardApplication(
        Application,
        {providers: [provideApplicationDocument(Document), provideRootProvider(RootProvider)]},
        context,
    );
}
