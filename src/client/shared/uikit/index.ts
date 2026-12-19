export {
    Flex,
    Provider as UIKitProvider,
    Text,
    ThemeContext,
    ThemeProvider,
    configure as configureUIKit,
    useDirection,
    useLang,
    useMobile,
    useThemeValue,
    type ProviderProps as UIKitProviderProps,
} from '@gravity-ui/uikit';

import type {Theme} from '@gravity-ui/uikit';

export function getRootClassName(theme: Theme): string {
    return `g-root g-root_theme_${theme}`;
}
