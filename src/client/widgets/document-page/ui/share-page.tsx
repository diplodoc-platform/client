import {useEffect, useRef, useState} from 'react';
import {Button, Popup, copyTextToClipboard} from '@gravity-ui/uikit';
import ArrowShapeTurnUpRight from '@gravity-ui/icons/ArrowShapeTurnUpRight';
import Check from '@gravity-ui/icons/Check';

import {getLocale} from '@/client/shared/locale';
import {useLang} from '@/client/shared/uikit';

import styles from './document-page.module.css';

export function SharePage({title, heading}: {title?: string; heading?: boolean}) {
    const {lang} = useLang();
    const {share: messages} = getLocale(lang).messages;
    const label = messages['share-text'];
    const anchor = useRef<HTMLButtonElement>(null);
    const [result, setResult] = useState<'copied' | 'failed'>();

    useEffect(() => {
        if (!result) return undefined;
        const timer = window.setTimeout(() => setResult(undefined), heading ? 3000 : 2000);
        return () => window.clearTimeout(timer);
    }, [heading, result]);

    async function share() {
        // Capture the current fragment and invoke Web Share in the original click.
        const url = window.location.href;
        const articleTitle = title ?? document.title;
        if (navigator.share) {
            try {
                await navigator.share({title: articleTitle, url});
                return;
            } catch (error) {
                if (
                    typeof error === 'object' &&
                    error !== null &&
                    'name' in error &&
                    error.name === 'AbortError'
                ) {
                    return;
                }
            }
        }

        const text = articleTitle ? articleTitle + '\n' + url : url;
        try {
            await copyTextToClipboard(text);
            setResult('copied');
        } catch {
            if (heading) setResult('failed');
            else window.prompt(label, text);
        }
    }

    if (!heading) {
        return (
            <button type="button" className={styles.share} aria-label={label} onClick={share}>
                <ArrowShapeTurnUpRight width={20} height={20} aria-hidden />
                <span role="status">{result === 'copied' && messages['link-copied-text']}</span>
            </button>
        );
    }

    const Icon = result === 'copied' ? Check : ArrowShapeTurnUpRight;
    return (
        <>
            <Button
                ref={anchor}
                className="dc-share-button dc-doc-page__share-button"
                view="flat-secondary"
                size="m"
                aria-label={label}
                onClick={share}
            >
                <Button.Icon>
                    <Icon width={24} height={24} aria-hidden />
                </Button.Icon>
            </Button>
            {result && (
                <Popup
                    anchorElement={anchor.current}
                    open
                    onOpenChange={() => setResult(undefined)}
                    className="dc-share-button__tooltip"
                    placement="bottom-end"
                    returnFocus={false}
                >
                    <span role="status" className="dc-share-button__tooltip-text">
                        {messages[result === 'copied' ? 'link-copied-text' : 'copy-failed-text']}
                    </span>
                </Popup>
            )}
        </>
    );
}
