/** The hosting preview server supplies the endpoint, including the encoded entry path. */
export function watchEntry(watchUrl: string) {
    const url = new URL(watchUrl);
    const page = url.searchParams.get('page');
    if (!page) return;

    const source = new EventSource(url);
    source.onmessage = ({data}) => {
        if (data === page) {
            source.close();
            window.location.reload();
        }
    };
}
