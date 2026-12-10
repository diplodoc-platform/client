# Маршрутизация и источник страниц

Общий маршрут SSR и браузера подготавливает страницу через React Query. Хост преобразует URL
в JSON-совместимый запрос; ядро не извлекает проект, язык или ревизию из пути. Фрагмент URL
не участвует в загрузке страницы. Нормализованный запрос целиком определяет ключ кэша.
Этот запрос является публичной идентичностью страницы (например, path/lang/version) и
сериализуется вместе с query key. Он не должен содержать auth tickets, cookies или секретный
request context. Такие значения остаются в замыкании источника данных конкретного запуска.

`createPageRouting<Request, Page>({id, path, resolveRequest})` описывает постоянный маршрут.
`routing.provideDataSource(source)` передаётся в providers конкретного запуска bootstrap.
Фабрика не хранит источник данных или изменяемое состояние. `usePage(routing)` из `/ui`
возвращает типизированную страницу; `PageLink` использует общий React Router.

Источник возвращает сериализуемый `PageResult<Page>`: страницу, redirect или ошибку с HTTP
статусом и заголовками. Ожидаемые ошибки могут передать подготовленные данные для UI
в `details` (текст и разрешённые ссылки). Хост определяет эти данные после проверки доступа.
React Router сохраняет данные ошибки при SSR и гидрации. Источник получает AbortSignal
текущей загрузки. Любое брошенное источником
значение считается неожиданным сбоем, включая строки, объекты и native Response; исходное
значение передаётся серверному хосту через `createErrorResponse`.
Request, Response, адаптеры и секреты запроса не передаются в HTML. Транспортные заголовки
ошибки или redirect остаются на HTTP-границе: non-page результаты наших запросов исключаются
из снимка React Query, а остальные запросы хоста сохраняют обычные правила dehydrate.

При подключении маршрута runtime создаёт собственный QueryClient или использует явно переданный
хостом. Серверный runtime принадлежит одному запросу. Loader вызывает владельца данных,
а в loaderData возвращает только null. Интерфейс читает данные из QueryClient. После рендеринга
SSR сериализует снимок; браузер восстанавливает его до создания маршрутизатора и React-рендеринга.
Восстановленная страница не запрашивается повторно. Состояние кэша не разделяется между SSR.
Стандартный `staleTime` равен Infinity; изменение данных требует явной invalidation со стороны
хоста. Неактивные браузерные запросы удаляются по стандартному конечному TTL React Query.
`BrowserRuntime.dispose()` освобождает маршрутизатор и созданный runtime браузерный QueryClient;
жизненным циклом явно переданного QueryClient управляет хост.

Пример общей композиции (публичные входы пакета):

```tsx
import {type ApplicationBootstrap, bootstrapApplication, createPageRouting} from '@diplodoc/client';
import {PageLink, usePage} from '@diplodoc/client/ui';

const pages = createPageRouting<{path: string}, {title: string}>({
  id: 'documentation',
  path: '/docs/*',
  resolveRequest: ({url}) => ({path: url.pathname}),
});

function Page() {
  const page = usePage(pages);

  return (
    <>
      <h1>{page.title}</h1>
      <PageLink to="/docs/next">Следующая</PageLink>
    </>
  );
}

// Один и тот же bootstrap используется в SSR и browser.
const bootstrap: ApplicationBootstrap = (context) => bootstrapApplication(Page, {}, context);
```

При запуске хост передаёт `pages.provideDataSource(source)` через `context.providers` (или
`renderToStreamApplication.providers`). Browser и SSR создают собственные реализации `source`.
Типы запроса и страницы в примере принадлежат хосту; ядро не задаёт внутреннюю модель BFF.

Redirect сохраняет HTTP-статус и заголовки. Ошибка отображается как маршрутная ошибка с исходным
статусом и транспортными заголовками. Её message всегда текстовый, независимо от входного
content-type; внутренний маршрутный Response использует text/plain, итоговый HTML — text/html.
Браузерные переходы того же origin используют SPA; внешние redirect
переходят к новому документу. Политику публикаций CLI и реальные BFF/CLI адаптеры добавляет их
интеграция отдельно. Существующий bootstrap без page routing продолжает работать.

`preserveFragment: true` у redirect явно просит сохранить fragment текущей навигации, если
target не задаёт собственный (включая пустой `#`). Например, BFF использует это для native
fallback, когда data API не может вернуть страницу. Loader применяет fragment после чтения
QueryClient, поэтому повторный cached redirect к тому же документу получает новый hash.
Browser runtime читает pending location своего маршрутизатора; при initial launch и
revalidation использует текущую location. Отменённая или другая навигация не отдаёт свой hash
старому запросу. В result сохраняется только флаг; fragment не входит в cache identity,
не передаётся источнику и не меняет модель страницы. Без флага redirect сохраняет прежнюю семантику.

Проверка: SSR и браузер используют одинаковую нормализацию и модель; hydration не обращается
к источнику за уже подготовленной страницей; SPA-переход меняет страницу без перезагрузки;
параллельные SSR не обмениваются данными; redirect/error сохраняют ответ; отменённая загрузка
не заменяет результат нового перехода. Используются fixtures, unit/integration тесты в JSDOM,
typecheck, lint и сборка клиента с проверкой viewer-потребителя. Полная статья и production
интеграция не входят в этот контракт.
