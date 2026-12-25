import type {FC, ReactNode} from 'react';

import styles from './article.module.css';

export type ArticleState = 'ready' | 'loading' | 'empty' | 'error';

interface ArticleBaseProps {
    id?: string;
    className?: string;
    /** A main landmark cannot be a descendant of an article element. */
    contentOwnsMain?: boolean;
    'aria-label'?: string;
    'aria-labelledby'?: string;
}

export type ArticleProps = ArticleBaseProps &
    (
        | {
              state?: 'ready';
              children: ReactNode;
              stateContent?: never;
          }
        | {
              state: Exclude<ArticleState, 'ready'>;
              children?: never;
              stateContent: ReactNode;
          }
    );

export const Article: FC<ArticleProps> = (props) => {
    const {className, id, state = 'ready'} = props;
    const Tag = props.contentOwnsMain ? 'div' : 'article';
    const articleClassName = className ? `${styles.article} ${className}` : styles.article;
    let stateRole: 'status' | 'alert' | undefined;

    if (state === 'loading') {
        stateRole = 'status';
    } else if (state === 'error') {
        stateRole = 'alert';
    }

    return (
        <Tag
            role={props.contentOwnsMain ? 'group' : undefined}
            className={articleClassName}
            id={id}
            aria-label={props['aria-label']}
            aria-labelledby={props['aria-labelledby']}
            aria-busy={state === 'loading' || undefined}
        >
            {state === 'ready' ? (
                props.children
            ) : (
                <div
                    className={state === 'error' ? `${styles.state} ${styles.error}` : styles.state}
                    role={stateRole}
                >
                    {props.stateContent}
                </div>
            )}
        </Tag>
    );
};
