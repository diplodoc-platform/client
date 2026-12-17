import {Fragment} from 'react';
import {Link} from '@gravity-ui/uikit';

import type {StaticArticleOptions, StaticPerson} from './types';

function Person({person: {name, avatar, url}}: {person: StaticPerson}) {
    const content = (
        <>
            {avatar && <img src={avatar} alt="" width={20} height={20} loading="lazy" />}
            {name}
        </>
    );
    return url ? <Link href={url}>{content}</Link> : content;
}

export function ArticleByline({
    byline: {author, contributors, editHref},
    updatedAt,
    lang,
}: {
    byline: NonNullable<StaticArticleOptions['byline']>;
    updatedAt?: string;
    lang: string;
}) {
    const ru = lang === 'ru';
    const date = updatedAt && new Date(updatedAt);
    return (
        <div className="dc-doc-page__updated">
            {author && (
                <div>
                    {ru ? 'Автор' : 'Author'} <Person person={author} />
                </div>
            )}
            {contributors.length > 0 && (
                <div>
                    {ru ? 'Участники' : 'Contributors'}{' '}
                    {contributors.map((person, index) => (
                        <Fragment key={index}>
                            {index > 0 && ', '}
                            <Person person={person} />
                        </Fragment>
                    ))}
                </div>
            )}
            {date && (
                <time dateTime={date.toISOString()}>
                    {ru ? 'Статья обновлена' : 'Updated'}{' '}
                    {date.toLocaleDateString(ru ? 'ru' : 'en', {
                        timeZone: 'Europe/Moscow',
                        dateStyle: 'long',
                    })}
                </time>
            )}
            {editHref && (
                <div>
                    <Link href={editHref} target="_blank" rel="noopener noreferrer">
                        {ru ? 'Редактировать' : 'Edit'}
                    </Link>
                </div>
            )}
        </div>
    );
}
