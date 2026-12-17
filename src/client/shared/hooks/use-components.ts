import {useEffect, useState} from 'react';

import {getLocale} from '@/client/shared/locale';
import {useLang} from '@/client/shared/uikit';

type Configurable = Pick<typeof import('@diplodoc/components'), 'configure'>;

const loadControls = () => import('./components-runtime');
const loadSearch = () => import('./search-runtime');

export function useComponents(enabled = true) {
    return useConfiguredComponents(loadControls, enabled);
}

export function useSearchComponents(onFailure: () => void) {
    return useConfiguredComponents(loadSearch, true, onFailure);
}

/** Components uses global i18n settings. Only configure it in the hydrated browser. */
function useConfiguredComponents<T extends Configurable>(
    load: () => Promise<T>,
    enabled: boolean,
    onFailure?: () => void,
) {
    const {lang} = useLang();
    const [components, setComponents] = useState<T>();

    useEffect(() => {
        if (!enabled) return undefined;

        let active = true;

        load()
            .then((module) => {
                if (!active) return;

                const locale = getLocale(lang);
                module.configure({lang: locale.lang, localeCode: locale.localeCode});
                setComponents(module);
            })
            .catch((error: unknown) => {
                if (!active) return;

                console.warn('Could not load interactive documentation controls', error);
                onFailure?.();
            });

        return () => {
            active = false;
        };
    }, [enabled, lang, load, onFailure]);

    return components;
}
