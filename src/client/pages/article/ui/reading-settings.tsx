import {useContext, useId} from 'react';
import Gear from '@gravity-ui/icons/Gear';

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

const labels = {
    en: {
        settings: 'Reading settings',
        textSize: 'Text size',
        theme: 'Theme',
        themes: new Map<ReadingTheme, string>([
            ['light', 'Light'],
            ['dark', 'Dark'],
            ['system', 'System'],
        ]),
        sizes: [
            ['s', 'Small'],
            ['m', 'Default'],
            ['l', 'Large'],
        ],
        wide: 'Wide article',
        miniToc: 'Article outline',
    },
    ru: {
        settings: 'Настройки чтения',
        textSize: 'Размер текста',
        theme: 'Тема',
        themes: new Map<ReadingTheme, string>([
            ['light', 'Светлая'],
            ['dark', 'Тёмная'],
            ['system', 'Системная'],
        ]),
        sizes: [
            ['s', 'Мелкий'],
            ['m', 'Обычный'],
            ['l', 'Крупный'],
        ],
        wide: 'Широкая статья',
        miniToc: 'Мини-оглавление',
    },
} as const;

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
    const text = lang === 'ru' ? labels.ru : labels.en;

    return (
        <details className={styles.settings} data-compact={compact}>
            <summary aria-label={text.settings} title={text.settings}>
                {compact && <Gear aria-hidden />}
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
