import {type ComponentType, useEffect, useState} from 'react';

import cx from 'clsx';

import {getLocale} from '@/client/shared/locale';
import {HeaderSettingsContext, useReadingLayout} from '@/client/shared/reading-layout';
import {hasHeaderControls} from '@/client/widgets/site-navigation/model';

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
    const {lang, messages} = getLocale(document.lang);
    const outline = messages['mini-toc'];
    const labels = {
        tocLabel: lang === 'ru' ? 'Документация' : 'Documentation',
        miniTocLabel:
            'article-navigation' in outline ? outline['article-navigation'] : outline.description,
    };

    function Application() {
        return <StandardPage {...labels} {...page} />;
    }

    function Document(props: Readonly<ApplicationDocumentProps>) {
        if (!page.navigation) return <StandardDocument {...props} {...document} />;

        return (
            <NavigationDocument
                {...props}
                {...document}
                controls={hasHeaderControls(page.navigation)}
            />
        );
    }

    const RootProvider = createStandardRootProvider({
        ...theme,
        lang: document.lang,
        direction: document.direction,
    });

    return bootstrapStandardApplication(
        Application,
        {providers: [provideApplicationDocument(Document), provideRootProvider(RootProvider)]},
        context,
    );
}

function NavigationDocument({
    controls,
    ...document
}: ApplicationDocumentProps & StandardDocumentOptions & {controls: boolean}) {
    const layout = useReadingLayout(controls);
    const [mobile, setMobile] = useState(false);

    useEffect(() => {
        if (!window.matchMedia) return undefined;

        const query = window.matchMedia('(max-width: 900px)');
        const update = () => setMobile(query.matches);
        update();
        query.addEventListener('change', update);
        return () => query.removeEventListener('change', update);
    }, []);

    const bodyClassName = cx('dc-root_document-page', mobile ? 'mobile' : 'desktop', {
        'dc-root_wide-format': layout[0].wide,
    });

    return (
        <HeaderSettingsContext.Provider value={controls ? layout : null}>
            <StandardDocument {...document} bodyClassName={bodyClassName} />
        </HeaderSettingsContext.Provider>
    );
}
