# Bootstrap и запуск приложения

Документ описывает низкоуровневую модель запуска и композиции приложения. Базовая реализация viewer использует те же контракты, но может скрывать от приложения-хоста ручную сборку корневого компонента, providers и HTML-документа.

На низком уровне один вариант приложения описывается корневым React-компонентом и постоянным набором providers. Общий bootstrap используется и на сервере, и в браузере; конкретное окружение определяется переданным runtime.

## Основные понятия

- `ApplicationBootstrap` связывает постоянную конфигурацию приложения с runtime одного запуска.
- `ApplicationRuntime` подготавливает приложение для конкретного окружения.
- `ApplicationScope` хранит типизированные зависимости одного запуска и закрывается для записи до построения React-дерева.
- `ApplicationProvider` добавляет значение или фабрику значения в scope.

Приложение-хост может заменить верхнеуровневые части композиции через `provideRootProvider` и `provideApplicationDocument`. Базовый runtime и эти расширения не зависят от конкретного варианта приложения.

## Собственная композиция приложения-хоста

Следующий пример показывает сценарий, в котором приложение-хост самостоятельно контролирует верхнеуровневую композицию. При использовании базовой реализации готовый bootstrap может предоставить сам пакет, а приложение-хост передаст только предусмотренную конфигурацию и расширения.

Для собственной композиции приложение экспортирует один bootstrap callback, который используется всеми точками запуска:

```tsx
import {
  type ApplicationBootstrap,
  type ApplicationConfig,
  bootstrapApplication,
} from '@diplodoc/client';
import {provideApplicationDocument, provideRootProvider} from '@diplodoc/client/ui';

import {App} from './app';
import {ApplicationDocument} from './application-document';
import {RootProvider} from './root-provider';

const applicationConfig = {
  providers: [provideRootProvider(RootProvider), provideApplicationDocument(ApplicationDocument)],
} satisfies ApplicationConfig;

export const bootstrap: ApplicationBootstrap = (context) => {
  return bootstrapApplication(App, applicationConfig, context);
};
```

В конфигурацию входят только значения, одинаковые для всех запусков этого варианта. Данные отдельного запроса передаются точкой запуска.

## Серверный запуск

```mermaid
flowchart TB
    Request["HTTP Request"] --> Host["Сервер приложения-хоста"]
    Manifest["Manifest клиентских ресурсов"] --> Host

    Host --> Runtime["createServerRuntime"]
    RequestData["Данные текущего запроса"] -.-> Runtime

    Runtime --> Bootstrap["ApplicationBootstrap"]
    Bootstrap --> Scope["ApplicationScope"]
    Scope --> Application["Общая React-композиция"]

    Application --> Render["renderToStreamApplication"]
    Runtime -.-> State["Сериализуемое состояние"]
    State --> Render

    Render --> Response["HTML Response<br/>разметка + transferred state"]
```

Server runtime создаётся отдельно для каждого запроса. Сервер приложения-хоста получает данные, записывает передаваемое в браузер состояние и запускает общий bootstrap:

```tsx
import type {Manifest} from '@diplodoc/client';
import {createServerRuntime, renderToStreamApplication} from '@diplodoc/client/server';

import {bootstrap} from './application';

export function renderApplication(request: Request, manifest: Manifest): Promise<Response> {
  const runtime = createServerRuntime({request, manifest});

  return renderToStreamApplication(bootstrap, {
    runtime,
    createErrorResponse(error) {
      console.error(error);

      return new Response('Internal Server Error', {status: 500});
    },
  });
}
```

При строгой политике CSP для статических страниц передайте `transferRouterState: true`
в `createServerRuntime`. Данные маршрута успешного ответа попадут в JSON
`diplodoc-app-state`, и браузер восстановит их без дополнительного встроенного скрипта.
По умолчанию и для маршрутов с ошибками сохраняется стандартная сериализация React Router.

Если браузеру нужны подготовленные сервером данные, приложение-хост записывает их до вызова рендеринга:

```tsx
runtime.transferredState.set(currentUserStateKey, currentUser);
```

SSR-инфраструктура добавляет финальное состояние после завершения React-потока, перед
`</body></html>`. Browser runtime читает тот же элемент `diplodoc-app-state` до рендеринга.
Для CSP хост передаёт `nonce` в `renderToStreamApplication`; он применяется к streaming-скриптам
React и скрипту состояния. В манифесте у ресурсов с `nonce` используется тот же nonce запроса.
В браузер передаётся только отметка о том, что ресурсу нужен nonce. Значение runtime читает из
атрибута скрипта состояния. Политикой CSP и HTTP-заголовками владеет хост.

В кастомном документе для потокового SSR и гидрации используйте `Html` и `Body`, переданные
через `provideApplicationDocument`. `Body` отмечает конец документа, чтобы SDK мог расположить
скрипты гидрации и состояние перед закрывающими тегами. Кастомный `<head>` может выводить
`HeadMetadata`. До завершения гидрации разметка документа должна совпадать с React-деревом.
Статические ресурсы хоста описывайте в манифесте. Счётчики и другие скрипты, которые вставляют
свои узлы в `<head>` или `<body>`, запускайте после гидрации.

Runtime сериализует состояние вместе с HTML. Способ получения `currentUser` остаётся ответственностью сервера приложения-хоста.

## Браузерный запуск

```mermaid
flowchart TB
    Html["HTML после SSR<br/>разметка + transferred state"] --> Runtime["createBrowserRuntime"]
    BrowserEntry["Browser entry приложения-хоста"] --> Runtime

    Runtime --> Bootstrap["Тот же ApplicationBootstrap"]
    Bootstrap --> Scope["Новый ApplicationScope"]
    Scope --> Application["Та же React-композиция"]

    Application --> Element["React element"]
    Element --> Hydration["hydrateRoot(document)"]
```

Browser runtime восстанавливает переданное сервером состояние и подготавливает ту же композицию для hydration:

```tsx
import {createBrowserRuntime} from '@diplodoc/client';
import {hydrateRoot} from 'react-dom/client';

import {bootstrap} from './application';

const runtime = createBrowserRuntime();
const initialized = await bootstrap({runtime});

hydrateRoot(document, initialized.element);
```

Browser entry владеет вызовом React DOM. `@diplodoc/client` возвращает подготовленный React element, но самостоятельно его не монтирует.

## Зависимости одного запуска

Типизированный token определяет контракт зависимости, а provider — её значение в конкретном приложении или запуске.

Фабрики выполняются при bootstrap в порядке объявления провайдеров, даже если их токены
не будут прочитаны. Фабрика видит только провайдеры, применённые до неё; ленивого выполнения
при первом чтении токена нет. Сначала применяются провайдеры запуска, затем провайдеры приложения.

Пример фабрики зависимости:

```tsx
import {createApplicationToken, provideFactory} from '@diplodoc/client';

export interface Logger {
  error(error: unknown): void;
}

export const loggerToken = createApplicationToken<Logger>('application.logger');

export const loggerProvider = provideFactory(loggerToken, () => {
  return console;
});
```

Корневой provider приложения-хоста получает read-only scope и публикует необходимые значения через специализированные React Context:

```tsx
import type {FC} from 'react';
import type {RootProviderProps} from '@diplodoc/client/ui';

import {LoggerProvider} from './logger-context';
import {loggerToken} from './logger';

export const RootProvider: FC<RootProviderProps> = (props) => {
  const {children, CoreProvider, scope} = props;
  const logger = scope.getOrThrow(loggerToken);

  return (
    <CoreProvider>
      <LoggerProvider value={logger}>{children}</LoggerProvider>
    </CoreProvider>
  );
};
```

Функциональные компоненты не должны использовать `ApplicationScope` как общий service locator. Scope задаёт границу инициализации, а React Context — способ использования зависимости внутри приложения.

## Время жизни

- Один `ApplicationBootstrap` используется серверной и браузерной точками запуска одного варианта приложения.
- Каждый вызов bootstrap создаёт новый `ApplicationScope`.
- Server runtime создаётся для одного HTTP-запроса и не переиспользуется между запросами.
- Browser runtime создаётся для одного запуска приложения.
- Между сервером и браузером передаётся только сериализуемое состояние, а не экземпляры сервисов.

## Границы публичного API

Корневой вход `@diplodoc/client` экспортирует bootstrap, DI-scope, runtime и типы состояния.
Визуальные компоненты, их props, hooks и UI bindings находятся в
`@diplodoc/client/ui`. Стандартные browser/runtime и SSR используют общую композицию,
поэтому сборщик должен обработать транзитивные импорты CSS. Изолированный импорт low-level API
проверяется на архиве в [руководстве по поставке пакета](release-package.md).

Стандартный runtime собирает готовую композицию с fallback-компонентами. Подмена через
`provideApplicationDocument` или `provideRootProvider` меняет поведение, но сама по себе
не гарантирует удаления fallback-кода из бандла. Для полного контроля хост собирает React-дерево
из выбранных `/ui`-компонентов и реализует `ApplicationRuntime.initialize`; стандартную
композицию и маршруты он при этом не импортирует.

Настройки `CoreProviders` относятся к React provider одного приложения.
Соседние приложения и SSR-запуски не разделяют состояние.
