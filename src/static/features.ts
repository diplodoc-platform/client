import type {StandardFeatures} from '../client/standard';

/** Public settings supplied by a static publisher, before resolving display defaults. */
export interface StaticFeatureOptions extends Omit<StandardFeatures, 'pdf' | 'tocLabel'> {
    readonly pdf?: {
        readonly href: string;
        readonly position?: string;
        readonly size?: string;
        readonly icon?: string;
    };
    readonly tocLabel?: {
        readonly title: string;
        readonly description?: string;
        /** Preserve explicit undefined from TocLabel with exactOptionalPropertyTypes. */
        readonly theme?: string | undefined;
    };
}

const labelThemes = [
    'normal',
    'info',
    'danger',
    'warning',
    'success',
    'utility',
    'unknown',
    'clear',
] as const;

function preparePdf(options: StaticFeatureOptions['pdf']): StandardFeatures['pdf'] {
    if (typeof options?.href !== 'string' || !options.href) return undefined;

    const {href, position, size, icon} = options;
    return {
        href,
        position: position === 'header' ? 'header' : 'toc',
        ...((size === 'S' || size === 'M' || size === 'L') && {size}),
        ...(typeof icon === 'string' && icon && {icon}),
    };
}

function prepareLabel(options: StaticFeatureOptions['tocLabel']): StandardFeatures['tocLabel'] {
    if (typeof options?.title !== 'string' || !options.title) return undefined;

    const {title, description} = options;
    const theme = labelThemes.find((value) => options.theme === value);
    return {
        title,
        ...(typeof description === 'string' && description && {description}),
        ...(theme && {theme}),
    };
}

export function prepareStaticFeatures(
    options: StaticFeatureOptions | undefined,
    showToc = true,
    singlePage = false,
): StandardFeatures | undefined {
    if (!options) return undefined;

    const {analytics, neuroExpert, feedback} = options;
    const pdf = preparePdf(options.pdf);
    const tocLabel = showToc && prepareLabel(options.tocLabel);

    const features = {
        ...(analytics && {analytics}),
        ...(neuroExpert && {neuroExpert}),
        ...(pdf && (showToc || pdf.position === 'header') && {pdf}),
        ...(tocLabel && {tocLabel}),
        ...(!singlePage && feedback && {feedback}),
    };

    return Object.keys(features).length ? features : undefined;
}
