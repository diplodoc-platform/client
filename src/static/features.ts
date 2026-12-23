import type {StandardFeatures} from '../client/standard';

/** Public settings supplied by a static publisher, before resolving display defaults. */
export interface StaticFeatureOptions extends Omit<StandardFeatures, 'pdf' | 'tocLabel'> {
    readonly pdf?: {
        readonly href: string;
        readonly position?: string;
        readonly size?: string;
        readonly icon?: string;
    };
    readonly tocLabel?:
        | StandardFeatures['tocLabel']
        | {
              readonly title: string;
              readonly description?: string;
              readonly theme?: string;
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

// Components uses m/l/xl for the three sizes exposed by StandardPdfControl as S/M/L.
function preparePdfSize(size: string | undefined) {
    if (size === 'S' || size === 'm') return 'S';
    if (size === 'M' || size === 'l') return 'M';
    if (size === 'L' || size === 'xl') return 'L';
    return undefined;
}

function preparePdf(options: StaticFeatureOptions['pdf']): StandardFeatures['pdf'] {
    if (typeof options?.href !== 'string' || !options.href) return undefined;

    const {href, position, icon} = options;
    const size = preparePdfSize(options.size);

    return {
        href,
        position: position === 'header' ? 'header' : 'toc',
        ...(size && {size}),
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
