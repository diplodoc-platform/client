import type {ComponentPropsWithoutRef, FC} from 'react';

import {useDirection, useLang} from '@/client/shared/uikit';

export interface HtmlProps extends ComponentPropsWithoutRef<'html'> {}

export const Html: FC<HtmlProps> = (props) => {
    const currentDirection = useDirection();
    const {lang: currentLang} = useLang();
    const {dir = currentDirection, lang = currentLang, ...otherProps} = props;

    return <html dir={dir} lang={lang} {...otherProps} />;
};
