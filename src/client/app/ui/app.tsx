import '../../styles.css';

import type {FC, ReactNode} from 'react';

import cx from 'clsx';

import {Flex, Text} from '@/client/shared/uikit';

export interface AppProps {
    children?: ReactNode;
    className?: string;
}

export const App: FC<AppProps> = (props) => {
    const {children} = props;

    return (
        <Flex className={cx('diplodoc-app__content', props.className)} direction="column">
            {children ?? (
                <Text as="h1" variant="display-2">
                    Diplodoc unified client foundation
                </Text>
            )}
        </Flex>
    );
};
