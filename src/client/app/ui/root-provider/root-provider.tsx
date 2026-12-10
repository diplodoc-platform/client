import type {ComponentType, FC, ReactNode} from 'react';

import type {ApplicationScope} from '@/client/app/lib/application';

import type {CoreProvidersProps} from './core-providers';

export interface RootProviderProps {
    children: ReactNode;
    CoreProvider: ComponentType<CoreProvidersProps>;
    scope: ApplicationScope;
}

export const RootProvider: FC<RootProviderProps> = (props) => {
    const {children, CoreProvider} = props;

    return <CoreProvider>{children}</CoreProvider>;
};
