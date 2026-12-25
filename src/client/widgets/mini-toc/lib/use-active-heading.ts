import {useEffect, useState} from 'react';

import {readHashId} from '@/client/entities/article/lib/reveal-hash-target';

import type {MiniTocItem} from '../ui/mini-toc';

type Heading = Pick<MiniTocItem, 'id'>;

export function useActiveHeading(headings: readonly Heading[], hash: string) {
    const [activeId, setActiveId] = useState<string>();

    useEffect(() => {
        const targets = headings.flatMap(({id}) => {
            const heading = document.getElementById(id);
            return heading ? [heading] : [];
        });
        const first = targets[0];
        const hashId = readHashId(hash);

        if (!first) {
            setActiveId(hashId);
            return undefined;
        }

        const root = document.scrollingElement ?? document.documentElement;
        function updateHeading() {
            const padding = Number.parseFloat(getComputedStyle(root).scrollPaddingTop) || 0;
            const margin = Number.parseFloat(getComputedStyle(first).scrollMarginTop) || 0;
            const limit = root.scrollHeight - window.innerHeight;
            const atEnd = limit > 1 && window.scrollY >= limit - 1;

            // At the scroll limit the requested heading may be visible below
            // the header. A hash change on a short page alone must not move focus.
            let active: HTMLElement | undefined;
            for (const target of targets) {
                const {height, top} = target.getBoundingClientRect();
                if (!height) continue;
                if (
                    atEnd &&
                    target.id === hashId &&
                    top >= padding + margin - 1 &&
                    top < window.innerHeight
                ) {
                    active = target;
                    break;
                }
                // Until a section enters the viewport the compact outline shows the page title.
                if (!atEnd && top > padding + margin + 1) {
                    if (!active && top < window.innerHeight) active = target;
                    break;
                }
                active = target;
            }
            setActiveId(active?.id);
        }

        updateHeading();
        window.addEventListener('scroll', updateHeading, {passive: true});
        window.addEventListener('resize', updateHeading);

        return () => {
            window.removeEventListener('scroll', updateHeading);
            window.removeEventListener('resize', updateHeading);
        };
    }, [headings, hash]);

    return activeId;
}
