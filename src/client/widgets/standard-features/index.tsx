import type {FeedbackSendData} from '@diplodoc/components';

import FileText from '@gravity-ui/icons/FileText';
import {Button, Label, Popover} from '@gravity-ui/uikit';

import {getLocale} from '@/client/shared/locale';
import {type StandardFeatures, useStandardFeatures} from '@/client/shared/standard-features';
import {useDirection, useLang} from '@/client/shared/uikit';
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
    const {lang} = useLang();
    const pdf = features?.pdf;
    if (pdf?.position !== position || !isWebUrl(pdf.href)) return null;

    // Keep custom SVG in an image context instead of inserting host markup in the document.
    const icon = pdf.icon?.trimStart().startsWith('<')
        ? 'data:image/svg+xml,' + encodeURIComponent(pdf.icon)
        : pdf.icon;
    const sizes = {
        S: {button: 'm', control: components?.ControlSizes.M, pixels: 16},
        M: {button: 'l', control: components?.ControlSizes.L, pixels: 20},
        L: {button: 'xl', control: components?.ControlSizes.XL, pixels: 20},
    } as const;
    const size = sizes[pdf.size ?? (position === 'toc' ? 'M' : 'S')];

    if (components) {
        return <components.PdfControl pdfLink={pdf.href} size={size.control} icon={icon} />;
    }

    // Components configures global translations. Match its link before the browser loads it.
    const label = getLocale(lang).messages.controls['pdf-text'];
    return (
        <Button
            href={pdf.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            title={label}
            className="dc-control"
            view="flat-secondary"
            size={size.button}
        >
            <Button.Icon>
                {icon ? (
                    <img src={icon} alt="" width={size.pixels} height={size.pixels} />
                ) : (
                    <FileText aria-hidden width={size.pixels} height={size.pixels} />
                )}
            </Button.Icon>
        </Button>
    );
}

export function StandardFeedback({aside = false}: {aside?: boolean}) {
    const {features, components, analytics, rating, setRating} = useStandardFeatures();
    const options = features?.feedback;
    if (!options || !components) return null;

    const selected = rating?.page === options.page ? rating.type : undefined;
    const onSendFeedback = (data: FeedbackSendData) => {
        if (data.type !== 'comment') {
            setRating?.({page: options.page, type: data.type});
        }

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
            view={aside ? components.FeedbackView.Regular : components.FeedbackView.Wide}
            isLiked={selected === 'like'}
            isDisliked={selected === 'dislike'}
            showComment={options.showComment}
            onSendFeedback={onSendFeedback}
        />
    );
    const placement = aside ? (
        <components.ControlsLayout isVerticalView>{control}</components.ControlsLayout>
    ) : (
        <div className="dc-doc-page__feedback">{control}</div>
    );

    return analytics ? (
        <components.AnalyticsProvider value={analytics}>{placement}</components.AnalyticsProvider>
    ) : (
        placement
    );
}
