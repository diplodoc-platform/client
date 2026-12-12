import {type ApplicationBootstrap, bootstrapApplication, createPageRouting} from '@diplodoc/client';
import {App, type ArticlePageData, ArticleRoute} from '@diplodoc/client/ui';

export const routing = createPageRouting<string, ArticlePageData>({
    id: 'installed-archive',
    resolveRequest: ({url}) => url.pathname,
});

function Application() {
    return (
        <App>
            <ArticleRoute routing={routing} shouldHandleLink={() => false} />
        </App>
    );
}

export const bootstrap: ApplicationBootstrap = (context) =>
    bootstrapApplication(Application, {}, context);
