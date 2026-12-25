import type {
    Analytics,
    FeedbackSendData,
    TocLabel,
    YandexMetrikaAdapterConfig,
} from '@diplodoc/components';

import {createContext, useContext} from 'react';

/** Optional public controls and integrations for a standard document. */
export interface StandardFeatures {
    readonly feedback?: {
        readonly url: string;
        readonly page: string;
        readonly showComment?: boolean;
        /** Static reader toolbar. Set false to keep only the article-end form. */
        readonly showAside?: boolean;
    };
    readonly tocLabel?: TocLabel;
    readonly pdf?: {
        readonly href: string;
        readonly position: 'header' | 'toc';
        readonly icon?: string;
        readonly size?: 'S' | 'M' | 'L';
    };
    readonly neuroExpert?: {type: 'widget'} | {type: 'search'; projectId: string};
    readonly analytics?: {
        readonly metrika?: readonly YandexMetrikaAdapterConfig[];
        readonly gtm?: {id: string; mode: 'base' | 'notification'; pathname: string};
    };
}

export interface FeedbackRating {
    page: string;
    type: FeedbackSendData['type'];
}

interface StandardFeaturesContextValue {
    features?: StandardFeatures;
    components?: typeof import('./hooks/components-runtime');
    analytics?: Analytics;
    rating?: FeedbackRating;
    setRating?: (rating: FeedbackRating) => void;
}

export const StandardFeaturesContext = createContext<StandardFeaturesContextValue>({});

export function useStandardFeatures() {
    return useContext(StandardFeaturesContext);
}
