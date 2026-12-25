import type {Contributor} from '@diplodoc/components';
import type {Manifest} from '../client';
import type {
    Language,
    SearchOptions,
    StandardDocumentOptions,
    StandardFeatures,
    StandardNavigation,
} from '../client/standard';
import type {ArticlePageData, StructuredPage} from '../client/ui';

import type {StaticFeatureOptions} from './features';
import type {StaticResources} from './manifest';

export interface StaticDocumentOptions extends Readonly<
    Omit<StandardDocumentOptions, 'htmlAttributes' | 'resources'>
> {
    /** Published languages. Translations are resolved from each article's alternates. */
    readonly langs?: readonly Language[];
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
    /**
     * @deprecated Ordinary articles always hydrate from the rendered document.
     * Both flag values are accepted for older publishers. Keep the article element
     * and its ID intact until hydration. Structured pages still transfer their model.
     */
    readonly staticContent?: boolean;
    readonly data?: ArticlePageData;
    readonly document: StaticDocumentOptions & StaticArticleOptions & {readonly manifest: Manifest};
}

type PublicContributor = Readonly<Partial<Pick<Contributor, 'name' | 'login' | 'url' | 'avatar'>>>;

export interface StaticArticleOptions {
    readonly tocTitle?: string;
    readonly editHref?: string;
    readonly byline?: {
        readonly author?: StaticPerson;
        readonly contributors: readonly StaticPerson[];
        readonly beforeArticle: boolean;
    };
}

export interface StaticPerson {
    readonly name: string;
    readonly url?: string;
    readonly avatar?: string;
}

interface StaticHeading {
    readonly title: string;
    readonly href: string;
    readonly level: number;
    readonly items?: readonly StaticHeading[];
}

interface StaticTocItem {
    readonly id: string;
    readonly name: string;
    readonly href?: string;
    readonly hidden?: boolean;
    readonly expanded?: boolean;
    readonly items?: readonly StaticTocItem[];
}

/** Transformed content and public metadata, before the static reader builds its page model. */
export interface StaticArticleSource {
    /** Publication-relative path, without query or fragment. */
    readonly path: string;
    readonly title?: string;
    /** The publisher sanitizes both HTML fields before rendering. */
    readonly headingHtml?: string;
    /** Plain text displayed above the article outline. */
    readonly summary?: string;
    readonly html: string;
    readonly headings?: readonly StaticHeading[];
    readonly structuredPage?: StructuredPage;
    readonly markdownHref?: string;
    /** Final public edit destination, after publisher permissions and VCS resolution. */
    readonly editHref?: string;
    readonly author?: PublicContributor;
    readonly contributors?: readonly PublicContributor[];
    readonly toc?: readonly StaticTocItem[];
    /** Visible TOC title, independent of the optional label badge. */
    readonly tocTitle?: string;
    readonly breadcrumbs?: ArticlePageData['navigation']['breadcrumbs'];
    readonly showToc?: boolean;
    readonly galleryEnabled?: boolean;
    readonly stage?: string;
    readonly metadata: Pick<
        ArticlePageData['article']['metadata'],
        'title' | 'canonical' | 'alternates' | 'tags'
    > & {
        readonly noIndex?: boolean;
        readonly meta?: readonly {name?: string; property?: string; content: string}[];
    };
}

export interface StaticPublication extends Omit<StaticPage, 'data' | 'document'> {
    readonly document: Omit<StaticPage['document'], 'features' | keyof StaticArticleOptions> & {
        readonly features?: StaticFeatureOptions;
    };
    readonly source: StaticArticleSource;
    readonly singlePage?: boolean;
    readonly data?: never;
}

type PublisherDocument = Omit<StaticPublication['document'], 'manifest' | 'pageConstructor'> & {
    readonly resources?: StaticResources;
};

/** The renderer chooses the page bundle and merges the publisher's resources. */
export type StaticRenderInput =
    | (Omit<StaticPublication, 'document'> & {readonly document: PublisherDocument})
    | {
          readonly nonce?: string;
          readonly document: Omit<PublisherDocument, 'features'> & {
              readonly searchPage: true;
              readonly search: SearchOptions;
          };
      };
