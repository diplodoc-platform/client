# Поставка общего клиента

`@diplodoc/client` — общий React-клиент для статического CLI и BFF. Хост владеет данными,
контролем доступа, URL, CSP, HTTP и публикацией ассетов. SDK предоставляет
композицию статьи, навигацию и контракты рендера.

| Вход                                | Контракт                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `@diplodoc/client`                  | Bootstrap, scope, состояние, browser runtime и общие контракты маршрутизации |
| `@diplodoc/client/standard`         | Стандартная страница, HTML-документ, поиск и управление темой                |
| `@diplodoc/client/static`           | Готовый серверный рендерер статических страниц                               |
| `@diplodoc/client/manifest`         | JSON с файлами готового браузерного приложения                               |
| `@diplodoc/client/ui`               | Готовая композиция, Article, TOC и точка расширения providers                |
| `@diplodoc/client/server`           | Runtime одного запроса и streaming SSR с передачей состояния                 |
| `@diplodoc/client/article-metadata` | Метаданные статьи без загрузки UI                                            |
| `@diplodoc/client/gallery`          | Необязательный ленивый адаптер галереи                                       |
| `@diplodoc/client/structured-page`  | Подготовка данных и ленивый рендер Leading и Page Constructor                |

Серверный вход `@diplodoc/client/server` использует Node.js 24 и его встроенные модули.

## Статическая публикация

Хост копирует файлы рядом с `@diplodoc/client/manifest` в публичный каталог.
Имена файлов и порядок CSS определяет сборка Client. Весь набор берётся из одной
версии пакета. Для статьи и поиска используется один браузерный вход.

```js
const {dirname, join} = require('node:path');
const {copyFileSync, mkdirSync} = require('node:fs');
const {createStaticRenderer} = require('@diplodoc/client/static');
const files = require('@diplodoc/client/manifest');
const source = dirname(require.resolve('@diplodoc/client/manifest'));
const target = 'site/assets';

mkdirSync(target, {recursive: true});
for (const name of [files.entry, ...files.css, ...files.async]) {
  copyFileSync(join(source, name), join(target, name));
}

const renderer = createStaticRenderer(files, '/assets/');

function renderArticle(source, document) {
  return renderer.render({source, document});
}
```

В `source` передаются путь относительно корня публикации, обработанный HTML, заголовки,
оглавление и публичные метаданные. Хост отвечает за очистку HTML, разрешение путей,
доступ к данным и политику CSP. Передавайте только разрешённые для публикации поля.
Метатеги от расширений достаточно указать в `document.extraMeta` один раз. Client
переносит управляемые теги в модель статьи, остальные выводит в документе.

`document.resources` принимает адреса стилей, скрипты расширений, `searchScript` и
`pageConstructorScript`. Client выбирает манифест по типу страницы, подключает
ресурсы в нужном порядке и включает обработчик Constructor при наличии его скрипта.
Хост может пропустить подготовку навигации и поиска, если
`renderer.supportsNavigation({pdfPage})` возвращает `false`.
Для страницы результатов поиска передайте `document.searchPage: true` и
`document.search`, опустив `source`.

Client формирует модель статьи, определяет активный пункт оглавления и сохраняет
якоря при заданном `baseHref`. До серверного рендера он применяет правила для
скрытого оглавления, полноэкранного конструктора, одностраничного документа
(`singlePage`) и печати (`document.pdfPage`). Браузер получает уже готовую модель.

Вызов `renderer.render` возвращает `Promise<string>` с полным HTML. Если хост уже
управляет манифестом и подготовил `data`, доступны прежние входы
`createStaticManifests` и `renderStaticPage`. Рендерер использует тот же `/standard`,
что и приложение с собственной сборкой. Точка входа `/static` работает с `require` и
`import` на Node.js 24 без обработки CSS. Для автономного исполняемого файла можно
скопировать один файл `require.resolve('@diplodoc/client/static')` вместе с загрузчиком.
Путь к ресурсам, данные, CSP и публикация HTML остаются у хоста. Гидратацию, тему
и восстановление состояния выполняет браузерный код Client.

## Собственная сборка хоста

Для приложения с серверной маршрутизацией доступны модульные входы с условиями `import` и `require`.
Готовый статический рендерер и его браузерные файлы в эти входы не импортируются.
CSS поставляется рядом с JS и подключается используемыми компонентами. Хост
собирает JS/CSS, публикует ассеты и передаёт их через manifest. Для стандартного SSR
используется сборщик, который обрабатывает CSS и ресурсы обычным способом, например
Vite с включением клиента и Gravity UI в SSR bundle. Прямой импорт всех входов
в Node без обработки CSS не входит в этот контракт. Для своих композиций хост выбирает
отдельные UI-компоненты или использует инфраструктуру bootstrap со своим runtime.
Подмена provider сама по себе не убирает стандартную композицию из bundle.

## Стандартная страница

Хост передаёт в `bootstrapStandardPage(options, context)` маршрут статьи, настройки
`document` и `theme`. Один набор параметров используется для SSR и гидратации.
SDK выводит CSP и базовый URL до загрузки ресурсов, получает манифест из runtime
и подключает дополнительные стили проекта через `document.resources`.
Если задан `searchHref`, форма отправляет GET с параметром `query`. Индекс,
поиск по данным и адрес выдачи остаются у хоста. SDK читает сохранённую тему
через `theme.restore` после гидратации и передаёт выбор пользователя в `theme.save`.

При собственной компоновке запускайте `bootstrapStandardApplication` с теми же
аргументами, что и у `bootstrapApplication`. До гидратации SDK загружает модуль
Leading или Page Constructor по метке серверной разметки. Обычным статьям
эти модули не нужны. При ручном вызове `hydrateRoot` без стандартного запуска
сначала дождитесь `preloadStructuredPage()` из `/structured-page`.

Для своего макета можно использовать `StandardPage`,
`StandardDocument` и `createStandardRootProvider` по отдельности. Для встраивания
в собственный макет есть `StandardArticleRoute`. Все эти компоненты доступны
из `@diplodoc/client/standard`.

Стандартный маршрут подключает галерею и рендер Leading и Page Constructor.
Для сборки этого входа установите `@diplodoc/components` и `@gravity-ui/page-constructor`
с их peer-зависимостями. Данные для структурированных страниц готовит
`prepareStructuredPage`. Для выборочного подключения компонентов доступен
`ArticleRoute` из `/ui`. Без загрузчика галереи изображения остаются частью документа.

## Проверка standalone-пакета

Для разработки используются React 18.3.1, UIKit 8, Components 6 и Page Constructor 9.
`@gravity-ui/dynamic-forms`, `final-form`, `react-final-form` и `react-waypoint` задают совместимый
граф для строгой установки Page Constructor 9 на React 18. Lockfile фиксирует версию React DOM.
При её обновлении повторите тесты потокового SSR, CSP nonce и установки собранного архива.
Установите зависимости из публичного реестра со строгой проверкой peer-зависимостей.

```sh
npm run lock
npm ci --strict-peer-deps
npm run typecheck
npm run lint
npm test
npm pack
```

Сохраните проверочный lockfile и контрольную сумму архива. Проверьте этот архив в CLI,
внутреннем и внешнем Viewer. Предварительные версии v6 публикуются с тегом `client6`.

Архив включает только опубликованные входы, их типы и ресурсы, необходимые для
сборки хоста. `npm pack` запускает чистую сборку с проверками publint
и Are The Types Wrong?. В `tools/installed-smoke` есть хост, который
проверяет типы CJS и ESM, SSR, гидрацию в Chromium, применение CSS и минимальный
бандл без необязательных UI-интеграций. Для проверки поместите эти файлы
в независимую временную папку, установите собранный архив через npm со строгой
проверкой peers, React 18.3.1, UIKit 8, подходящие типы, TypeScript, Vite,
`@vitejs/plugin-react` и Playwright. Затем выполните `tsc -p tsconfig.json`
и `node verify.ts` из этой папки.
