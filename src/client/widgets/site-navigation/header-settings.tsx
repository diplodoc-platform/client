import {useContext} from 'react';

import {useComponents} from '@/client/shared/hooks/use-components';
import {HeaderSettingsContext} from '@/client/shared/reading-layout';
import {ReadingThemeContext} from '@/client/shared/reading-theme';
import {useStandardFeatures} from '@/client/shared/standard-features';
import {useThemeValue} from '@/client/shared/uikit';

export function HeaderSettings({showLayout}: {readonly showLayout: boolean}) {
    const layout = useContext(HeaderSettingsContext);
    const theme = useContext(ReadingThemeContext);
    const resolved = useThemeValue();
    const components = useComponents();
    const {analytics} = useStandardFeatures();

    if (!components || !layout) return null;

    const [{textSize, wide, showMiniToc}, change] = layout;
    const {SettingsControl, ControlsLayout, ControlSizes, TextSizes, Theme} = components;
    const canSwitch = theme?.options.includes('light') && theme.options.includes('dark');
    const selectedSize = Object.values(TextSizes).find((value) => value === textSize);

    const control = (
        <ControlsLayout controlSize={ControlSizes.L}>
            <SettingsControl
                textSize={selectedSize}
                onChangeTextSize={(size) => change((current) => ({...current, textSize: size}))}
                theme={resolved === 'dark' || resolved === 'dark-hc' ? Theme.Dark : Theme.Light}
                onChangeTheme={canSwitch ? theme?.onChange : undefined}
                wideFormat={wide}
                onChangeWideFormat={
                    showLayout
                        ? (value) => change((current) => ({...current, wide: value}))
                        : undefined
                }
                showMiniToc={showMiniToc}
                onChangeShowMiniToc={
                    showLayout
                        ? (value) => change((current) => ({...current, showMiniToc: value}))
                        : undefined
                }
            />
        </ControlsLayout>
    );

    return analytics ? (
        <components.AnalyticsProvider value={analytics}>{control}</components.AnalyticsProvider>
    ) : (
        control
    );
}
