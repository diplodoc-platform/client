import {useLang} from '@/client/shared/uikit';

import styles from './article.module.css';

type Props = {
    tags?: readonly string[];
    getTagLink?: (tag: string) => string | undefined;
};

export function ArticleTags({tags, getTagLink}: Props) {
    const {lang} = useLang();
    if (!tags?.length) return null;

    const title = lang === 'ru' ? 'Теги' : 'Tags';

    return (
        <div className="dc-tags">
            <h2 className={`${styles.tagTitle} dc-tags__title`}>{title}</h2>
            <ul className={`${styles.tags} dc-tags__list`} aria-label={title}>
                {tags.map((tag) => {
                    const href = getTagLink?.(tag);
                    const className = `${styles.tag} dc-tags__tag`;

                    return (
                        <li key={tag}>
                            {href ? (
                                <a className={className} href={href}>
                                    {tag}
                                </a>
                            ) : (
                                <span className={className}>{tag}</span>
                            )}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
