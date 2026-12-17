import Pencil from '@gravity-ui/icons/Pencil';
import {Link} from '@gravity-ui/uikit';

import {getLocale} from '../client/shared/locale';
import type {StaticArticleOptions, StaticPerson} from './types';

function Person({person: {name, avatar, url}, author}: {person: StaticPerson; author?: boolean}) {
    const label = author ? name : name.replace(/\s+(\S)\S*/gu, ' $1.');
    const content = (
        <>
            {avatar ? (
                <img src={avatar} alt="" width={24} height={24} loading="lazy" />
            ) : (
                <span aria-hidden>{Array.from(name)[0]}</span>
            )}
            {label}
        </>
    );

    return url ? (
        <Link className="dc-static-person" href={url} title={name}>
            {content}
        </Link>
    ) : (
        <span className="dc-static-person" title={name}>
            {content}
        </span>
    );
}

export function EditLink({href, lang}: {href: string; lang: string}) {
    const {label, messages} = getLocale(lang);
    const title = label('Edit', 'Редактировать', messages.controls['edit-text']);
    return (
        <a
            className="dc-static-edit"
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            title={title}
            aria-label={title}
        >
            <Pencil aria-hidden width={16} height={16} />
        </a>
    );
}

export function ArticleByline({
    byline: {author, contributors},
    updatedAt,
    lang,
}: {
    byline: NonNullable<StaticArticleOptions['byline']>;
    updatedAt?: string;
    lang: string;
}) {
    const {messages, localeCode} = getLocale(lang);
    const title = (labels: {title: string; 'no-author-title': string}) =>
        author ? labels.title : labels['no-author-title'];
    const date = updatedAt && new Date(updatedAt);

    return (
        <div className="dc-doc-page__updated">
            {author && (
                <div>
                    {messages.authors.title} <Person person={author} author />
                </div>
            )}
            {contributors.length > 0 && (
                <div>
                    {title(messages.contributors)}{' '}
                    {contributors.map((person, index) => (
                        <Person key={index} person={person} />
                    ))}
                </div>
            )}
            {date && (
                <time dateTime={date.toISOString()}>
                    {title(messages['updated-at-date'])}{' '}
                    {date.toLocaleDateString(localeCode, {
                        timeZone: 'Europe/Moscow',
                        dateStyle: 'long',
                    })}
                </time>
            )}
        </div>
    );
}
