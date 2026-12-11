import type {ArticleMetadataValue} from '@/client/entities/article';

export interface PageRouteLocation {
    readonly url: URL;
    readonly params: Readonly<Record<string, string | undefined>>;
}

export type PageRedirectStatus = 301 | 302 | 303 | 307 | 308;

interface PageErrorLink {
    label: string;
    href: string;
}

/** Presentation prepared by the host after it resolves access and HTTP status. */
export interface PageErrorDetails {
    text?: string;
    access?: {href: string; label?: string};
    navigation?: PageErrorLink;
    alternatives?: PageErrorLink[];
}

export type PageResult<Page> =
    | {kind: 'page'; data: Page}
    | {
          kind: 'redirect';
          location: string;
          status?: PageRedirectStatus;
          headers?: Record<string, string>;
          /** Inherit the current navigation fragment unless the target specifies its own. */
          preserveFragment?: boolean;
      }
    | {
          kind: 'error';
          status: number;
          message: string;
          headers?: Record<string, string>;
          details?: PageErrorDetails;
      };

export interface PageDataSource<Request, Page> {
    load(request: Request, context: {signal: AbortSignal}): PromiseLike<PageResult<Page>>;
}

export interface PageRoutingOptions<Request, Page = unknown> {
    readonly id: string;
    readonly path?: string;
    resolveRequest(location: PageRouteLocation): Request;
    selectMetadata?(page: Page): ArticleMetadataValue | undefined;
}

declare const pageRoutingTypes: unique symbol;

export interface PageRouting<Request, Page> {
    readonly id: string;
    readonly [pageRoutingTypes]?: {request: Request; page: Page};
}
