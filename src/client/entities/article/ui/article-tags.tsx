import {useLang} from '@/client/shared/uikit';

import styles from './article.module.css';

export function ArticleTags({tags}: {tags?: readonly string[]}) {
    const {lang} = useLang();
    if (!tags?.length) return null;

    return (
        <ul className={styles.tags} aria-label={lang === 'ru' ? 'Метки статьи' : 'Article tags'}>
            {tags.map((tag) => (
                <li className={styles.tag} key={tag}>
                    {tag}
                </li>
            ))}
        </ul>
    );
}
