import {type ApplicationBootstrap, bootstrapApplication} from '@diplodoc/client';
import {
    App,
    ArticleMetadata,
    ArticlePage,
    type ArticlePageData,
    provideApplicationDocument,
} from '@diplodoc/client/ui';

const page: ArticlePageData = {
    article: {
        id: 'installed-archive',
        title: 'Installed archive',
        html: '<h1 id="archive">Installed archive</h1>',
        headings: [{id: 'archive', text: 'Installed archive', href: '#archive', level: 1}],
        metadata: {title: 'Installed package metadata'},
    },
    navigation: {items: [{id: 'current', href: '/', text: 'Installed archive'}]},
};

const document = provideApplicationDocument(({Html, Head, Body, children}) => (
    <Html>
        <Head>
            <ArticleMetadata metadata={page.article.metadata} />
        </Head>
        <Body>{children}</Body>
    </Html>
));

function Application() {
    return (
        <App>
            <ArticlePage {...page} />
        </App>
    );
}

export const bootstrap: ApplicationBootstrap = (context) =>
    bootstrapApplication(Application, {providers: [document]}, context);
