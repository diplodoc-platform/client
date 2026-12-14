import {useEffect, useState} from 'react';

import {useLang} from '@/client/shared/uikit';

type Components = typeof import('./components-runtime');

/** Components uses global i18n settings. Only configure it in the hydrated browser. */
export function useComponents(enabled = true) {
    const {lang} = useLang();
    const [components, setComponents] = useState<Components>();

    useEffect(() => {
        if (!enabled) return undefined;

        let active = true;

        import('./components-runtime')
            .then((module) => {
                if (!active) return;

                module.configure({lang: lang === 'ru' ? 'ru' : 'en'});
                setComponents(module);
            })
            .catch((error: unknown) => {
                if (active)
                    console.warn('Could not load interactive documentation controls', error);
            });

        return () => {
            active = false;
        };
    }, [enabled, lang]);

    return components;
}
