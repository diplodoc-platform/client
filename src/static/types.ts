import type {Manifest} from '../client';
import type {
    SearchOptions,
    StandardDocumentOptions,
    StandardFeatures,
    StandardNavigation,
} from '../client/standard';
import type {ArticlePageData} from '../client/ui';

export interface StaticDocumentOptions extends Readonly<
    Omit<StandardDocumentOptions, 'htmlAttributes' | 'resources'>
> {
    readonly features?: StandardFeatures;
    /** Absolute EventSource URL. The page parameter identifies this document. */
    readonly watchUrl?: string;
    readonly pdfPage?: boolean;
    readonly navigation?: StandardNavigation;
    readonly search?: SearchOptions;
    readonly searchPage?: boolean;
    readonly pageConstructor?: boolean;
    readonly direction: 'ltr' | 'rtl';
}

export interface StaticPage {
    readonly nonce?: string;
    readonly staticContent?: boolean;
    readonly data?: ArticlePageData;
    readonly document: StaticDocumentOptions & {readonly manifest: Manifest};
}
