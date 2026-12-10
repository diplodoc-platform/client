import '../../styles.css';

import type {FC, ReactNode} from 'react';

import {Flex, Text} from '@/client/shared/uikit';

export interface AppProps {
    children?: ReactNode;
}

export const App: FC<AppProps> = (props) => {
    const {children} = props;

    return (
        <Flex className="diplodoc-app__content" direction="column">
            {children ?? (
                <Text as="h1" variant="display-2">
                    Diplodoc unified client foundation
                </Text>
            )}
        </Flex>
    );
};
