import {type PropsWithChildren, useEffect, useMemo, useState} from 'react';

import {useComponents} from '@/client/shared/hooks/use-components';
import {
    type FeedbackRating,
    type StandardFeatures,
    StandardFeaturesContext,
} from '@/client/shared/standard-features';

// Inline host integrations must not insert nodes into a document React is still hydrating.
function NeuroExpertReady() {
    useEffect(() => {
        document.dispatchEvent(new Event('diplodoc:neuroexpert-ready'));
    }, []);

    return null;
}

export function StandardFeaturesProvider({
    features,
    mobileMenu,
    children,
}: PropsWithChildren<{features?: StandardFeatures; mobileMenu?: boolean}>) {
    const components = useComponents(Boolean(features || mobileMenu));
    const [rating, setRating] = useState<FeedbackRating>();
    const {gtm, metrika} = features?.analytics ?? {};
    const analytics = useMemo(() => {
        if (!components || !metrika?.length) return undefined;

        const adapters = metrika.map((counter) => new components.YandexMetrikaAdapter(counter));
        return new components.Analytics({adapters});
    }, [components, metrika]);
    const context = useMemo(
        () => ({features, components, analytics, rating, setRating}),
        [features, components, analytics, rating],
    );

    useEffect(() => {
        analytics?.init();
    }, [analytics]);

    // Keep the article mounted while the browser loads interactive controls.
    return (
        <StandardFeaturesContext.Provider value={context}>
            {children}
            {components && gtm && (
                <components.ConsentPopup
                    router={{pathname: gtm.pathname}}
                    gtmId={gtm.id}
                    consentMode={gtm.mode}
                />
            )}
            {components && features?.neuroExpert?.type === 'widget' && (
                <components.Widgets>
                    <NeuroExpertReady />
                </components.Widgets>
            )}
            {components && features?.neuroExpert?.type === 'search' && <NeuroExpertReady />}
        </StandardFeaturesContext.Provider>
    );
}
