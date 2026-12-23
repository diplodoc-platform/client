import {useContext, useId} from 'react';
import Gear from '@gravity-ui/icons/Gear';

import {getLocale} from '@/client/shared/locale';
import {useNavigationAnalytics} from '@/client/shared/navigation-analytics';
import type {ReadingSettingsValue} from '@/client/shared/reading-layout';
import {type ReadingTheme, ReadingThemeContext} from '@/client/shared/reading-theme';
import {useLang} from '@/client/shared/uikit';

import styles from './reading-settings.module.css';

interface ReadingSettingsProps {
    value: ReadingSettingsValue;
    onChange: (value: ReadingSettingsValue) => void;
    hasHeadings: boolean;
    compact?: boolean;
    showLayoutSettings: boolean;
}

function readingLabels(language: string) {
    const {
        lang,
        label,
        messages: {controls},
    } = getLocale(language);
    return {
        settings: label('Reading settings', 'Настройки чтения', controls['settings-text']),
        textSize: lang === 'en' ? 'Text size' : controls.label_text_size,
        theme: controls.label_theme,
        themes: new Map<ReadingTheme, string>([
            ['light', controls.label_light_theme],
            ['dark', controls.label_dark_theme],
            ['system', lang === 'ru' ? 'Системная' : 'System'],
        ]),
        sizes: [
            ['s', lang === 'ru' ? 'Мелкий' : controls.description_s_text_size],
            ['m', lang === 'ru' ? 'Обычный' : controls.description_m_text_size],
            ['l', lang === 'ru' ? 'Крупный' : controls.description_l_text_size],
        ],
        wide: label('Wide article', 'Широкая статья', controls.label_wide_format),
        miniToc: label('Article outline', 'Мини-оглавление', controls.label_show_mini_toc),
    } as const;
}

export function ReadingSettings({
    value,
    onChange,
    hasHeadings,
    compact,
    showLayoutSettings,
}: ReadingSettingsProps) {
    const groupId = useId();
    const readingTheme = useContext(ReadingThemeContext);
    const {lang} = useLang();
    const text = readingLabels(lang);
    const track = useNavigationAnalytics();

    return (
        <details
            className={styles.settings}
            data-compact={compact}
            onToggle={(event) => {
                if (compact && event.currentTarget.open) track('DOCS_HEADER-SETTINGS_CLICK');
            }}
        >
            <summary aria-label={text.settings} title={text.settings}>
                {compact && <Gear width={16} height={16} aria-hidden />}
                {text.settings}
            </summary>
            <div className={styles.panel}>
                {readingTheme && readingTheme.options.length > 1 && (
                    <fieldset>
                        <legend>{text.theme}</legend>
                        {readingTheme.options.map((theme) => (
                            <label key={theme}>
                                <input
                                    type="radio"
                                    name={`${groupId}-theme`}
                                    value={theme}
                                    checked={readingTheme.value === theme}
                                    onChange={() => readingTheme.onChange(theme)}
                                />
                                {text.themes.get(theme)}
                            </label>
                        ))}
                    </fieldset>
                )}
                <fieldset>
                    <legend>{text.textSize}</legend>
                    {text.sizes.map(([size, label]) => (
                        <label key={size}>
                            <input
                                type="radio"
                                name={groupId}
                                value={size}
                                checked={value.textSize === size}
                                onChange={() => onChange({...value, textSize: size})}
                            />
                            {label}
                        </label>
                    ))}
                </fieldset>
                {showLayoutSettings && (
                    <label>
                        <input
                            type="checkbox"
                            checked={value.wide}
                            onChange={(event) => onChange({...value, wide: event.target.checked})}
                        />
                        {text.wide}
                    </label>
                )}
                {showLayoutSettings && hasHeadings && (
                    <label>
                        <input
                            type="checkbox"
                            checked={value.showMiniToc}
                            onChange={(event) =>
                                onChange({...value, showMiniToc: event.target.checked})
                            }
                        />
                        {text.miniToc}
                    </label>
                )}
            </div>
        </details>
    );
}
