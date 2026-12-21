import type {ComponentProps} from 'react';

import {useComponents} from '@/client/shared/hooks/use-components';
import {isWebUrl} from '@/client/shared/web-url';

type Target = {tld?: string; href?: string};
export type Language = string | ({lang: string} & Target);

interface Props {
    lang: string;
    langs: readonly Language[];
    availableLangs?: readonly string[];
    onChangeLang: (lang: string, options?: Target) => void;
    compact?: boolean;
    mobile?: boolean;
}

// LangControl calls Intl.DisplayNames for every option. A single invalid project
// locale or region must not take down the header or the article.
function isValidLanguage(item: Language) {
    const {lang, href, tld} = typeof item === 'string' ? {lang: item} : item;
    if (href && !isWebUrl(href)) return false;
    if (tld && !/^[a-z]{2}$/iu.test(tld)) return false;

    try {
        return Boolean(Intl.getCanonicalLocales(lang)[0]);
    } catch {
        return false;
    }
}

export function StandardLanguageControl({compact, mobile, ...props}: Readonly<Props>) {
    const components = useComponents();
    const langs = props.langs.filter(isValidLanguage);

    if (!components || langs.length < 2) return null;

    const {ControlsLayout, ControlSizes, LangControl, MobileControls} = components;
    // Components handles BCP 47 tags but still declares a closed enum of UI locales.
    const options = {...props, langs, availableLangs: props.availableLangs ?? []};

    if (mobile) {
        return (
            <MobileControls
                controlSize={ControlSizes.L}
                userSettings={options as ComponentProps<typeof MobileControls>['userSettings']}
            />
        );
    }

    return (
        <ControlsLayout controlSize={compact ? ControlSizes.M : ControlSizes.L}>
            <LangControl {...(options as ComponentProps<typeof LangControl>)} />
        </ControlsLayout>
    );
}
