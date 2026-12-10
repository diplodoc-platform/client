import {describe, expect, it} from 'vitest';

import {TransferStorage, createStateKey} from './transfer-storage';

describe('TransferStorage', () => {
    it('does not return inherited properties as state', () => {
        const storage = new TransferStorage();

        expect(storage.get(createStateKey('constructor'))).toBeUndefined();
        expect(storage.get(createStateKey('toString'), 'fallback')).toBe('fallback');
    });

    it('serializes reserved names as own keys without changing the state prototype', () => {
        const state = {};
        const storage = new TransferStorage(state);
        const key = createStateKey<{safe: boolean}>('__proto__');
        storage.set(key, {safe: true});

        expect(Object.getPrototypeOf(state)).toBe(Object.prototype);
        expect(storage.get(key)).toEqual({safe: true});
        expect(JSON.parse(storage.serialize())).toEqual(JSON.parse('{"__proto__":{"safe":true}}'));
    });
});
