import type {FeedbackSendData} from '@diplodoc/components';

import {Label, Popover} from '@gravity-ui/uikit';

import {type StandardFeatures, useStandardFeatures} from '@/client/shared/standard-features';
import {useDirection} from '@/client/shared/uikit';
import {isWebUrl} from '@/client/shared/web-url';

export type {StandardFeatures} from '@/client/shared/standard-features';

export function StandardTocHeader() {
    const {features} = useStandardFeatures();
    return features?.tocLabel ? <TocBadge label={features.tocLabel} /> : null;
}

function TocBadge({label}: {readonly label: NonNullable<StandardFeatures['tocLabel']>}) {
    const direction = useDirection();

    const badge = (
        <Label size="xs" theme={label.theme}>
            {label.title}
        </Label>
    );
    if (!label.description) return badge;

    return (
        <Popover
            content={label.description}
            placement={direction === 'rtl' ? 'left' : 'right'}
            hasArrow
            strategy="fixed"
        >
            <button type="button" className="diplodoc-app__toc-label">
                {badge}
            </button>
        </Popover>
    );
}

export function StandardPdfControl({position}: {readonly position: 'header' | 'toc'}) {
    const {features, components} = useStandardFeatures();
    const pdf = features?.pdf;
    if (pdf?.position !== position || !isWebUrl(pdf.href)) return null;

    if (!components) {
        return (
            <a href={pdf.href} target="_blank" rel="noopener noreferrer">
                PDF
            </a>
        );
    }

    const {ControlSizes, PdfControl} = components;
    const sizes = {S: ControlSizes.M, M: ControlSizes.L, L: ControlSizes.XL};
    const defaultSize = position === 'toc' ? ControlSizes.L : ControlSizes.M;
    const size = pdf.size ? sizes[pdf.size] : defaultSize;

    // Keep custom SVG in an image context instead of inserting host markup in the document.
    const icon = pdf.icon?.trimStart().startsWith('<')
        ? 'data:image/svg+xml,' + encodeURIComponent(pdf.icon)
        : pdf.icon;

    return <PdfControl pdfLink={pdf.href} size={size} icon={icon} />;
}

export function StandardFeedback() {
    const {features, components, analytics} = useStandardFeatures();
    const options = features?.feedback;
    if (!options || !components) return null;

    const onSendFeedback = (data: FeedbackSendData) => {
        fetch(options.url, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                ...data,
                page: options.page,
                timestamp: new Date().toISOString(),
            }),
        }).catch((error: unknown) => console.warn('Failed to send feedback', error));
    };
    const control = (
        <components.Feedback
            key={options.page}
            view={components.FeedbackView.Wide}
            showComment={options.showComment}
            onSendFeedback={onSendFeedback}
        />
    );

    return analytics ? (
        <components.AnalyticsProvider value={analytics}>{control}</components.AnalyticsProvider>
    ) : (
        control
    );
}
