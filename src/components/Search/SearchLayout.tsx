import type {NavigationData} from '../ConstructorPage/navigationTypes';
import type {Props as HeaderControlsProps} from '../HeaderControls';

import {PageConstructor, PageConstructorProvider} from '@gravity-ui/page-constructor';

import {CustomControls, HeaderControlsProvider} from '../App/CustomControls';
import {useNavigation} from '../ConstructorPage/useNavigation';

import {Page} from './Page';

type Props = {
    navigation: NavigationData;
    controls: HeaderControlsProps;
};

const content = {blocks: [{type: 'page', resetPaddings: true}]};

export function SearchLayout({navigation, controls}: Readonly<Props>) {
    const {layout, custom} = useNavigation({toc: {navigation}}, controls, CustomControls);

    return (
        <HeaderControlsProvider value={controls}>
            <PageConstructorProvider
                theme={controls.theme}
                projectSettings={{disableCompress: true}}
            >
                <PageConstructor
                    navigation={layout}
                    custom={{navigation: custom, blocks: {page: Page}}}
                    content={content}
                />
            </PageConstructorProvider>
        </HeaderControlsProvider>
    );
}
