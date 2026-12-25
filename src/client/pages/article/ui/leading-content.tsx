import {DocLeadingPage} from '@diplodoc/components';

import {useMobile} from '@/client/shared/uikit';

import type {StructuredPage} from '../model/structured-page';

interface Props {
    data: Extract<StructuredPage, {kind: 'leading'}>['data'];
    pathname: string;
}

export default function LeadingContent({data, pathname}: Props) {
    const isMobile = useMobile();

    return (
        <DocLeadingPage
            leading
            data={{...data, description: data.description ?? '', meta: {}}}
            toc={{}}
            router={{pathname}}
            hideToc
            useMainTag={false}
            isMobile={isMobile}
        />
    );
}
