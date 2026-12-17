export function assertSerializable(value: unknown, ancestors = new Set<object>()): void {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return;
    }

    if (typeof value === 'number' && Number.isFinite(value)) {
        return;
    }

    if (typeof value !== 'object' || ancestors.has(value)) {
        throw new TypeError('Page requests and results must be JSON-serializable');
    }

    const prototype = Object.getPrototypeOf(value);

    if (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null) {
        throw new TypeError('Page requests and results must contain only plain JSON values');
    }

    ancestors.add(value);

    for (const item of Object.values(value)) {
        assertSerializable(item, ancestors);
    }

    ancestors.delete(value);
}

function compareKeys(left: string, right: string): number {
    if (left === right) return 0;

    return left < right ? -1 : 1;
}

export function serializePageRequest(request: unknown): string {
    assertSerializable(request);

    return JSON.stringify(request, (_key, value: unknown) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            return Object.fromEntries(
                Object.keys(value)
                    .sort(compareKeys)
                    .map((key) => [key, Reflect.get(value, key)]),
            );
        }

        return value;
    });
}
