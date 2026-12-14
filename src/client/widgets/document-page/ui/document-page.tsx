import type {FC, ReactNode} from 'react';

import styles from './document-page.module.css';

export interface DocumentPageProps {
    children: ReactNode;
    navigation?: ReactNode;
    aside?: ReactNode;
    beforeArticle?: ReactNode;
    afterArticle?: ReactNode;
    contentId?: string;
    /** The embedded renderer supplies its own main landmark. */
    contentOwnsMain?: boolean;
    className?: string;
    wide?: boolean;
}

export const DocumentPage: FC<DocumentPageProps> = (props) => {
    const {afterArticle, aside, beforeArticle, children, className, contentId, navigation} = props;
    const Content = props.contentOwnsMain ? 'div' : 'main';
    const hasNavigation =
        navigation !== undefined && navigation !== null && typeof navigation !== 'boolean';
    const hasAside = aside !== undefined && aside !== null && typeof aside !== 'boolean';
    const pageClassName = [
        styles.page,
        'dc-doc-layout dc-doc-page',
        hasNavigation && styles.withNavigation,
        hasAside && styles.withAside,
        props.wide && styles.wide,
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div className={pageClassName}>
            {hasNavigation && <div className={styles.navigation}>{navigation}</div>}
            <Content
                className={`${styles.content} dc-doc-page__main dc-doc-page__content`}
                id={contentId}
                tabIndex={-1}
            >
                {beforeArticle}
                {children}
                {afterArticle}
            </Content>
            {hasAside && <aside className={`${styles.aside} dc-doc-page__aside`}>{aside}</aside>}
        </div>
    );
};
