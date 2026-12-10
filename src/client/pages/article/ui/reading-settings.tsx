import {useContext, useId} from 'react';

import {type ReadingTheme, ReadingThemeContext} from '@/client/shared/reading-theme';
import {useLang} from '@/client/shared/uikit';

import styles from './reading-settings.module.css';

export interface ReadingSettingsValue {
    textSize: 's' | 'm' | 'l';
    wide: boolean;
    showMiniToc: boolean;
}

interface ReadingSettingsProps {
    value: ReadingSettingsValue;
    onChange: (value: ReadingSettingsValue) => void;
    hasHeadings: boolean;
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
    showLayoutSettings,
}: ReadingSettingsProps) {
    const groupId = useId();
    const readingTheme = useContext(ReadingThemeContext);
    const {lang} = useLang();
    const text = lang === 'ru' ? labels.ru : labels.en;

    return (
        <details className={styles.settings}>
            <summary>{text.settings}</summary>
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
        </details>
    );
}
