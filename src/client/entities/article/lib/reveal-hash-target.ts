export function readHashId(hash: string): string | undefined {
    if (!hash || hash === '#') {
        return undefined;
    }

    try {
        return decodeURIComponent(hash.slice(1));
    } catch {
        return undefined;
    }
}

export function revealHashTarget(
    container: HTMLElement,
    hash: string,
    selectTab: (id: string, options: {scrollToElement: boolean}) => void,
): void {
    const id = readHashId(hash);
    const target = id ? container.ownerDocument.getElementById(id) : null;

    if (!target || !container.contains(target)) {
        return;
    }

    revealAncestors(target, container, selectTab);

    // On reload the browser can restore the scroll position without focusing the
    // summary. Restore keyboard access only if the reader has not focused a control.
    const {ownerDocument} = target;
    if (target.matches('details > summary') && ownerDocument.activeElement === ownerDocument.body) {
        target.focus({preventScroll: true});
    }

    // Already-visible targets should not move the reader to a different section.
    const rect = target.getBoundingClientRect();
    const viewport = container.ownerDocument.defaultView;
    if (!viewport || !rect.height || rect.top < 0 || rect.bottom > viewport.innerHeight) {
        target.scrollIntoView({block: 'start'});
    }
}

function revealAncestors(
    target: HTMLElement,
    container: HTMLElement,
    selectTab: (id: string, options: {scrollToElement: boolean}) => void,
) {
    const ancestors: HTMLElement[] = [];
    let parent = target.parentElement;

    while (parent && parent !== container) {
        ancestors.push(parent);
        parent = parent.parentElement;
    }

    for (const element of ancestors.reverse()) {
        if (element instanceof HTMLDetailsElement) {
            element.open = true;
        }

        if (element.getAttribute('role') === 'tabpanel') {
            const tabId = element.getAttribute('aria-labelledby');

            if (tabId && !element.classList.contains('active')) {
                selectTab(tabId, {scrollToElement: false});
            }
        }
    }
}
