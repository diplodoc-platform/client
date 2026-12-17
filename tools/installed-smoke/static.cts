import type {
    StaticFeatureOptions,
    StaticManifest,
    StaticRenderInput,
} from '@diplodoc/client/static';

type AssertFalse<T extends false> = T;

export type RequiresSearchOptions = AssertFalse<
    {
        document: {lang: 'en'; direction: 'ltr'; baseHref: '/'; searchPage: true};
    } extends StaticRenderInput
        ? true
        : false
>;
export type RequiresNumericCounter = AssertFalse<
    {analytics: {metrika: [{id: string}]}} extends StaticFeatureOptions ? true : false
>;
export type RequiresConstructorStyles = AssertFalse<
    {article: string[]; leading: string[]} extends StaticManifest['styles'] ? true : false
>;
