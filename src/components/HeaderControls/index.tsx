import type {AvailableLangs, Lang, LangOptions, TextSizes, Theme} from '@diplodoc/components';

import {memo} from 'react';
import {ControlSizes, Controls, ControlsLayout} from '@diplodoc/components';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type OnChangeCallback = (value: any) => void;

export type Props = {
    mobileView: boolean;

    theme: Theme;
    onChangeTheme: OnChangeCallback;
    textSize?: TextSizes;
    onChangeTextSize?: OnChangeCallback;
    wideFormat?: boolean;
    onChangeWideFormat?: OnChangeCallback;
    showMiniToc?: boolean;
    onChangeShowMiniToc?: OnChangeCallback;
    lang: Lang | `${Lang}`;
    langs: (Lang | `${Lang}`)[];
    onChangeLang?: (lang: `${Lang}` | Lang, options?: LangOptions) => void;
    availableLangs?: AvailableLangs;
};

export const HeaderControls = memo<Props>(
    ({
        mobileView,

        theme,
        onChangeTheme,

        textSize,
        onChangeTextSize,

        wideFormat,
        onChangeWideFormat,

        showMiniToc,
        onChangeShowMiniToc,

        lang,
        langs,
        onChangeLang,

        availableLangs = [],
    }) => {
        return (
            // Close the settings popup when its trigger moves into the mobile menu.
            <ControlsLayout
                key={mobileView ? 'mobile' : 'desktop'}
                controlClassName={'Control'}
                controlSize={ControlSizes.L}
                isWideView={mobileView}
                isMobileView={mobileView}
            >
                <Controls
                    className={'Controls'}
                    theme={theme}
                    onChangeTheme={onChangeTheme}
                    wideFormat={wideFormat}
                    onChangeWideFormat={onChangeWideFormat}
                    showMiniToc={showMiniToc}
                    onChangeShowMiniToc={onChangeShowMiniToc}
                    textSize={textSize}
                    onChangeTextSize={onChangeTextSize}
                    lang={lang}
                    langs={langs}
                    onChangeLang={onChangeLang}
                    availableLangs={availableLangs}
                />
            </ControlsLayout>
        );
    },
);

HeaderControls.displayName = 'HeaderControls';
