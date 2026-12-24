/** The child URL is the only opt-in. The parent may be cross-origin. */
export function applyStaticEmbed(frame: Window): boolean {
    const root = frame.document.documentElement;
    if (root.dataset.clientRenderer !== 'new-cli') return false;

    // Both the blocking head script and hydration run this check. The URL can
    // change between them, so a previous marker is never proof of opt-in.
    if (frame.top && frame !== frame.top && root.dataset.pdfPage !== 'true') {
        const values = new URLSearchParams(frame.location.search).getAll('embed');
        if (values.length === 1 && values[0] === 'true') {
            root.dataset.staticEmbed = 'true';
            return true;
        }
    }

    delete root.dataset.staticEmbed;
    return false;
}
