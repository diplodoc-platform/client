export {
    StandardPage,
    StandardArticleRoute,
    type StandardPageProps,
    type StandardArticleRouteProps,
} from './app/ui/standard-page';
export {
    StandardDocument,
    type StandardDocumentOptions,
} from './app/ui/application-document/standard-document';
export {
    createStandardRootProvider,
    type StandardThemeOptions,
} from './app/ui/root-provider/standard-root-provider';
export {
    bootstrapStandardApplication,
    bootstrapStandardPage,
    type StandardPageOptions,
} from './app/lib/bootstrap-standard-page';
export {
    bootstrapStandardSearchPage,
    type StandardSearchPageOptions,
} from './app/lib/bootstrap-standard-search-page';
export {StandardLanguageControl, type Language} from './widgets/language-control';
export {getLocale as getStandardLocale} from './shared/locale';
export {isStandardNavigation, type StandardNavigation} from './widgets/site-navigation/model';
export type {
    LocalSearchOptions,
    ExternalSearchOptions,
    AlgoliaSearchOptions,
    SearchOptions,
} from './entities/local-search/types';
export type {StandardFeatures} from './widgets/standard-features';
