import {useLang} from '@/client/shared/uikit';

import styles from './article.module.css';

export function ArticleTags({tags}: {tags?: readonly string[]}) {
    const {lang} = useLang();
    if (!tags?.length) return null;

    const title = lang === 'ru' ? 'Метки статьи' : 'Article tags';

    return (
        <div className="dc-tags">
            <span className="dc-tags__title">{title}</span>
            <ul className={`${styles.tags} dc-tags__list`} aria-label={title}>
                {tags.map((tag) => (
                    <li className={`${styles.tag} dc-tags__tag`} key={tag}>
                        {tag}
                    </li>
                ))}
            </ul>
        </div>
    );
}
