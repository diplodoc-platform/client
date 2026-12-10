import '@gravity-ui/page-constructor/styles/styles.css';

import {PageConstructor, PageConstructorProvider, Theme} from '@gravity-ui/page-constructor';

import {useLang, useMobile, useThemeValue} from '@/client/shared/uikit';

import type {StructuredPage} from '../model/structured-page';

interface Props {
    data: Extract<StructuredPage, {kind: 'constructor'}>['data'];
    pathname: string;
    isServer: boolean;
}

export default function ConstructorContent({data, pathname, isServer}: Props) {
    const {lang} = useLang();
    const isMobile = useMobile();
    const theme = useThemeValue();

    return (
        <PageConstructorProvider
            theme={theme === 'dark' || theme === 'dark-hc' ? Theme.Dark : Theme.Light}
            locale={{lang: lang === 'ru' ? 'ru' : 'en'}}
            location={{pathname}}
            isMobile={isMobile}
            ssrConfig={{isServer}}
            projectSettings={{disableCompress: true}}
        >
            <PageConstructor content={data} />
        </PageConstructorProvider>
    );
}
