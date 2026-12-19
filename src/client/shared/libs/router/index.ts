export {RouterProvider, type RouterProviderProps, usePageRouterError} from './router-provider';
export {
    createBrowserRouter,
    createStaticHandler,
    createStaticRouter,
    Outlet as RouteOutlet,
    ScrollRestoration,
    Link as PageLink,
    redirect,
    isRouteErrorResponse,
    useLocation,
    useMatches,
    useNavigate,
    useParams,
    useRevalidator,
    useRouteError,
    useRouteLoaderData,
    type LoaderFunctionArgs,
    type RouteObject,
} from 'react-router';
export type {StaticRouterHydrationData} from './types';
