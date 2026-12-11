import {type JSX, useContext} from 'react';
import {
    type RouterProviderProps as ClientRouterProviderProps,
    UNSAFE_DataRouterStateContext as DataRouterStateContext,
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

export function usePageRouterError(): {error: unknown} | undefined {
    // The document head is an ancestor of the page route's error boundary.
    const state = useContext(DataRouterStateContext);

    if (!state?.errors) {
        return undefined;
    }

    const {errors, matches} = state;
    const match = matches.find(({route}) => Object.hasOwn(errors, route.id));

    return match && {error: errors[match.route.id]};
}
