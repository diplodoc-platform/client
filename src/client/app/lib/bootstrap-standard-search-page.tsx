import type {LocalSearchOptions} from '@/client/entities/local-search/types';
import {LocalSearchPage} from '@/client/pages/search';

import type {ApplicationDocumentProps} from '../ui/application-document';
import {
    StandardDocument,
    type StandardDocumentOptions,
} from '../ui/application-document/standard-document';
import {
    type StandardThemeOptions,
    createStandardRootProvider,
} from '../ui/root-provider/standard-root-provider';
import {
    type BootstrapContext,
    bootstrapApplication,
    provideApplicationDocument,
    provideRootProvider,
} from './application';

export interface StandardSearchPageOptions {
    document: StandardDocumentOptions;
    theme: StandardThemeOptions;
    search: LocalSearchOptions;
}

/** Render a static search document, then run queries against its local worker in the browser. */
export function bootstrapStandardSearchPage<Result>(
    options: StandardSearchPageOptions,
    context: BootstrapContext<Result>,
) {
    const {document, theme, search} = options;
    const lang = document.lang === 'ru' ? 'ru' : 'en';

    function Document(props: Readonly<ApplicationDocumentProps>) {
        return (
            <StandardDocument
                {...props}
                {...document}
                resources={
                    <>
                        <title>{lang === 'ru' ? 'Поиск' : 'Search'}</title>
                        {document.resources}
                    </>
                }
            />
        );
    }

    const RootProvider = createStandardRootProvider({
        ...theme,
        lang,
        direction: document.direction,
    });

    return bootstrapApplication(
        () => <LocalSearchPage search={search} />,
        {providers: [provideApplicationDocument(Document), provideRootProvider(RootProvider)]},
        context,
    );
}
