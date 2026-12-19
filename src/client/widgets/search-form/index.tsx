import type {Ref} from 'react';

import {Button, TextInput} from '@gravity-ui/uikit';

import {getLocale} from '@/client/shared/locale';
import {useLang} from '@/client/shared/uikit';

import styles from './search-form.module.css';

export function SearchForm({
    inputRef,
    href,
    defaultQuery,
    queryName = 'query',
    placeholder,
}: {
    readonly inputRef?: Ref<HTMLInputElement>;
    readonly href: string;
    readonly defaultQuery?: string;
    readonly queryName?: string;
    readonly placeholder?: string;
}) {
    const {lang} = useLang();
    // A native GET replaces the action query. Retain the host's public search scope.
    const [path] = href.split('#', 1);
    const params = new URLSearchParams(path.split('?').slice(1).join('?'));
    params.delete(queryName);

    const locale = getLocale(lang);
    const {search} = locale.messages;
    const label = locale.label(
        'Search documentation',
        'Поиск по документации',
        search.search_placeholder,
    );

    return (
        <form action={href} method="get" className={styles.form} role="search" aria-label={label}>
            {Array.from(params, ([name, value], index) => (
                <input key={index} type="hidden" name={name} value={value} />
            ))}
            <TextInput
                controlRef={inputRef}
                className={styles.input}
                defaultValue={defaultQuery}
                name={queryName}
                type="search"
                placeholder={placeholder ?? label}
                controlProps={{'aria-label': label, required: true}}
            />
            <Button type="submit" view="normal">
                {search.search_action}
            </Button>
        </form>
    );
}
