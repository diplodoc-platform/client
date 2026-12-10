import {
    type ApplicationProvider,
    type ApplicationScope,
    createApplicationToken,
    provide,
} from '@/client/app/lib/application';
import {
    type PageDataSource,
    type PageRouting,
    type PageRoutingOptions,
    type PageService,
    createPageService,
} from '@/client/entities/page';

const pageServiceToken = createApplicationToken<PageService>('application.page-service');

export function createPageRouting<Request, Page>(
    options: PageRoutingOptions<Request>,
): PageRouting<Request, Page> & {
    provideDataSource(source: PageDataSource<Request, Page>): ApplicationProvider;
} {
    if (!options.id || options.id === 'root') {
        throw new TypeError('A page route requires a non-empty id different from "root"');
    }

    return {
        id: options.id,
        provideDataSource(source) {
            return provide(pageServiceToken, createPageService(options, source));
        },
    };
}

export function resolvePageService(scope: ApplicationScope): PageService | undefined {
    return scope.get(pageServiceToken);
}
