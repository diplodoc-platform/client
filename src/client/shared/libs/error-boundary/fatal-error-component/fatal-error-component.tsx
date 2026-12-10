import type {FC} from 'react';
import {type FallbackProps, getErrorMessage} from 'react-error-boundary';

export type FatalErrorComponentProps = FallbackProps;

export const FatalErrorComponent: FC<FatalErrorComponentProps> = (props) => {
    const {error} = props;

    return (
        <html lang="en">
            <head>
                <meta charSet="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
                <title>Diplodoc viewer error</title>
            </head>
            <body>
                <main role="alert">
                    <h1>Application error</h1>
                    <p>{getErrorMessage(error)}</p>
                </main>
            </body>
        </html>
    );
};
