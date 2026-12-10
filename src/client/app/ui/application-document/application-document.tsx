import type {ComponentType, FC, ReactNode} from 'react';

import type {BodyProps} from './body';
import type {HeadProps} from './head';
import type {HtmlProps} from './html';

export interface ApplicationDocumentProps {
    Body: ComponentType<BodyProps>;
    children?: ReactNode;
    Head: ComponentType<HeadProps>;
    Html: ComponentType<HtmlProps>;
}

export const ApplicationDocument: FC<ApplicationDocumentProps> = (props) => {
    const {Body, children, Head, Html} = props;

    return (
        <Html>
            <Head />
            <Body>{children}</Body>
        </Html>
    );
};
