import type {FC} from 'react';

import {type FallbackProps, getErrorMessage} from '@/client/shared/libs/error-boundary';

export type BodyErrorFallbackProps = FallbackProps;

export const BodyErrorFallback: FC<BodyErrorFallbackProps> = (props) => {
    const {error} = props;

    return (
        <main role="alert">
            <h1>Application error</h1>
            <p>{getErrorMessage(error)}</p>
        </main>
    );
};
