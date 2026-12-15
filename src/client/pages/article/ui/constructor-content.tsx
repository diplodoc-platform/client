import '@gravity-ui/page-constructor/styles/styles.css';

import {useMemo} from 'react';
import {
    type AnalyticsContextProps,
    PageConstructor,
    PageConstructorProvider,
    Theme,
} from '@gravity-ui/page-constructor';

import {useStandardFeatures} from '@/client/shared/standard-features';
import {useLang, useMobile, useThemeValue} from '@/client/shared/uikit';

import type {StructuredPage} from '../model/structured-page';
import {constructorCards} from './constructor-cards';

interface Props {
    data: Extract<StructuredPage, {kind: 'constructor'}>['data'];
    pathname: string;
    isServer: boolean;
}

export default function ConstructorContent({data, pathname, isServer}: Props) {
    const {lang} = useLang();
    const isMobile = useMobile();
    const theme = useThemeValue();
    const {analytics} = useStandardFeatures();
    const events = useMemo<AnalyticsContextProps | undefined>(() => {
        if (!analytics) return undefined;

        return {
            sendEvents(items) {
                for (const {name, counters, ...params} of items) {
                    analytics.track(name, params, {
                        includeKeys: counters?.include,
                        excludeKeys: counters?.exclude,
                    });
                }
            },
        };
    }, [analytics]);

    return (
        <PageConstructorProvider
            theme={theme === 'dark' || theme === 'dark-hc' ? Theme.Dark : Theme.Light}
            locale={{lang: lang === 'ru' ? 'ru' : 'en'}}
            location={{pathname}}
            analytics={events}
            isMobile={isMobile}
            ssrConfig={{isServer}}
            projectSettings={{disableCompress: true}}
        >
            <PageConstructor content={data} custom={constructorCards} />
        </PageConstructorProvider>
    );
}
