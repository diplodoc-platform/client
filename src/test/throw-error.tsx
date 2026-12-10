import type {FC} from 'react';

export interface ThrowErrorProps {
    error: Error;
}

export const ThrowError: FC<ThrowErrorProps> = (props) => {
    const {error} = props;

    throw error;
};
