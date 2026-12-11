# Поставка общего клиента

`@diplodoc/client` — общий React-клиент для статического CLI и BFF. Хост владеет данными,
контролем доступа, URL, CSP, HTTP, манифестом и публикацией ассетов. SDK предоставляет
композицию статьи, навигацию и контракты рендера.

| Вход                                | Контракт                                                                     |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| `@diplodoc/client`                  | Bootstrap, scope, состояние, browser runtime и общие контракты маршрутизации |
| `@diplodoc/client/ui`               | Готовая композиция, Article, TOC и точка расширения providers                |
| `@diplodoc/client/server`           | Runtime одного запроса и streaming SSR с передачей состояния                 |
| `@diplodoc/client/article-metadata` | Метаданные статьи без загрузки UI                                            |
| `@diplodoc/client/gallery`          | Необязательный ленивый адаптер галереи                                       |
| `@diplodoc/client/structured-page`  | Подготовка данных и ленивый рендер Leading и Page Constructor                |

Серверный вход `@diplodoc/client/server` использует Node.js 24 и его встроенные модули.

В архиве JS и декларации каждого входа имеют условия `import` и `require`.
CSS поставляется рядом с JS и подключается используемыми компонентами. Хост
собирает JS/CSS, публикует ассеты и передаёт их через manifest. Для стандартного SSR
используется сборщик, который обрабатывает CSS и ресурсы обычным способом, например
Vite с включением клиента и Gravity UI в SSR bundle. Прямой импорт всех входов
в Node без обработки CSS не входит в этот контракт. Для своих композиций хост выбирает
отдельные UI-компоненты или использует инфраструктуру bootstrap со своим runtime.
Подмена provider сама по себе не убирает стандартную композицию из bundle.

`CoreProviders` подключает React и UIKit. Для Leading и Page Constructor CLI и BFF
передают в `ArticleRoute` общий `StructuredPageContent`. Он использует контекст документа,
подключает provider конструктора при рендере его блоков и получает данные через
`prepareStructuredPage`. Страницы с расширениями или оформлением хоста используют прежний маршрут.
Галерея подключается передачей `loadArticleGallery` из `/gallery` в `ArticleRoute`.
CLI и Viewer устанавливают полный `@diplodoc/components` и используют его публичный экспорт `Gallery`.
Без loader пакет сохраняет исходные изображения как часть документа.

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
