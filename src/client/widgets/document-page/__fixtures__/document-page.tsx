import {useState} from 'react';

import {Article} from '@/client/entities/article';

import {DocumentPage} from '../index';

export function DocumentPageFixture() {
    const [expanded, setExpanded] = useState(false);

    return (
        <DocumentPage
            contentId="fixture-content"
            navigation={
                <nav aria-label="Разделы документации">
                    <a href="/guide">Руководство</a>
                </nav>
            }
            aside={
                <nav aria-label="На этой странице">
                    <a href="#fixture-heading">Начало работы</a>
                </nav>
            }
            beforeArticle={<div>Путь к статье</div>}
            afterArticle={<div>Действия со статьёй</div>}
        >
            <Article aria-labelledby="fixture-heading">
                <h1 id="fixture-heading">Начало работы</h1>
                <p>Статья из подготовленных данных</p>
                <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                >
                    Подробнее
                </button>
                {expanded && <p>Дополнительная информация</p>}
            </Article>
        </DocumentPage>
    );
}
