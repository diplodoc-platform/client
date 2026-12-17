# Migrating from v5

Choose the integration by who produces HTML. Upgrade the renderer, browser assets and
the code that reads the manifest together. Keep the previous HTML and its complete
asset directory available for rollback. Use a versioned asset directory if pages are
cached independently.

| v5 integration                                           | v6 replacement                                                                                                                                                                                       |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/ssr` with `preprocess`, `render` and a host HTML shell | Use `/static` for prebuilt pages or `/server` with an application bootstrap per request. Both own the full document.                                                                                 |
| `/styles`, named bundles and separate RTL files          | For static pages copy all assets next to `/manifest` in their original layout. Set the document language and direction. For a custom application let the bundler process the CSS imported by the UI. |
| `diplodoc-state` and a root element                      | The document includes `diplodoc-app-state`. Use the matching loader. Tools that inspect the state should select the JSON script, parse the new state and check that it is present.                   |
| Search worker types                                      | Keep the type-only imports `ISearchWorkerApi`, `ISearchWorkerConfig` and `ISearchProviderConfig` from the package root. The worker entry is `/search-worker`.                                        |

## Static sites

On Node.js 24, use the public static renderer. The publisher transforms and sanitizes
the article, resolves URLs, and selects public metadata. The renderer creates the
document, navigation, state and script tags. Do not mount v5 or inject another loader.

```js
const {createStaticRenderer} = require('@diplodoc/client/static');
const files = require('@diplodoc/client/manifest');
const renderer = createStaticRenderer(files, '_bundle/client/');

async function renderIntro() {
  return renderer.render({
    source: {
      path: 'index.html',
      title: 'Intro',
      html: '<h1>Intro</h1><p>First steps</p>',
      metadata: {title: 'Intro'},
    },
    document: {lang: 'en', direction: 'ltr', baseHref: './'},
  });
}
```

Copy `files.entry`, `files.css` and `files.async` from the directory of
`require.resolve('@diplodoc/client/manifest')` to `_bundle/client/`. The last list
includes the early theme reader and the portable loader for relative asset URLs.
The renderer chooses the page styles and script order. Pass a CSP nonce to
`render` if required. Test nested URLs, fragment links, direct disk access and
navigation with JavaScript disabled.

Pass `source.breadcrumbs` explicitly to display a trail. Hosts can supply `tocTitle`,
`author`, `contributors` and the final public `editHref` when allowed. Keep private
repository paths and contributor details out of the input. The static reader respects
the v5 session preferences for theme, text size, width, MiniTOC and reading mode.

## Server applications

Follow [application bootstrap](application-bootstrap.md) and
[page routing](page-routing.md). Use one compatible React 18.3.1 and React DOM
installation. Keep the same application configuration and providers for SSR and
hydration. Create a fresh server runtime and query client per request. Only
dehydrate data intended for that reader. Supply `createErrorResponse` for failures
before the response and `onError` to observe rendering and state serialization errors.
An error after streaming starts can terminate the response.

See [package entry points and peer dependencies](release-package.md) for the UI
and structured-page adapters. Before rollout, check direct navigation, Back, search,
language and theme changes, console errors and the application-specific extensions
against the previous site. Roll back HTML and assets together.
