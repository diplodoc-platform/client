export function isWebUrl(value: unknown): value is string {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
        const {protocol} = new URL(value, 'https://docs.invalid/');
        return protocol === 'https:' || protocol === 'http:';
    } catch {
        return false;
    }
}
