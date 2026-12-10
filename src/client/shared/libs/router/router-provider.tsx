import type {JSX} from 'react';
import {
    type RouterProviderProps as ClientRouterProviderProps,
    RouterProvider as ReactRouterProvider,
    StaticRouterProvider,
    type StaticRouterProviderProps,
} from 'react-router';

export type RouterProviderProps = StaticRouterProviderProps | ClientRouterProviderProps;

export function RouterProvider(props: ClientRouterProviderProps): JSX.Element;
export function RouterProvider(props: StaticRouterProviderProps): JSX.Element;
export function RouterProvider(props: RouterProviderProps): JSX.Element {
    if ('context' in props && props.context) {
        return <StaticRouterProvider {...props} />;
    }

    return <ReactRouterProvider {...props} />;
}
