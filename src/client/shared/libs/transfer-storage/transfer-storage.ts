import {
    type TransferredState,
    type TransferredStateKey,
    createTransferredStateKey,
} from './transferred-state';

import {escapeHtml} from './escape-html';

export type StateKey<T> = TransferredStateKey<T>;

export type TransferState = Record<string, unknown>;

export type SerializeFn = (state: TransferState) => string;

export class TransferStorage implements TransferredState {
    #state: TransferState;
    #serializeCallbacks = new Map<StateKey<unknown>, () => unknown>();
    #serializeFn: SerializeFn;

    static from(script: HTMLScriptElement | undefined) {
        return new TransferStorage(deserializeTransferState(script));
    }

    constructor(initialState: TransferState = {}, serializeFn: SerializeFn = serializer) {
        this.#state = initialState;
        this.#serializeFn = serializeFn;
    }

    get isEmpty() {
        return Object.keys(this.#state).length === 0;
    }

    set<T>(key: StateKey<T>, value: T) {
        this.#write(key, value);
    }

    get<T>(key: StateKey<T>): T | undefined;
    get<T>(key: StateKey<T>, defaultValue: T): T;
    get<T>(key: StateKey<T>, defaultValue?: T): T | undefined {
        const value = this.has(key) ? (Reflect.get(this.#state, key) as T | undefined) : undefined;

        return value === undefined ? defaultValue : value;
    }

    getOrThrow<T>(key: StateKey<T>) {
        if (this.has(key)) {
            // eslint-disable-next-line security/detect-object-injection -- has(key) выше проверяет собственное свойство этого #state
            return this.#state[key] as T;
        }

        throw new Error(`Missing required state for key "${key}"`);
    }

    has(key: StateKey<unknown>) {
        return Object.prototype.hasOwnProperty.call(this.#state, key);
    }

    delete(key: StateKey<unknown>) {
        // eslint-disable-next-line security/detect-object-injection -- delete удаляет только собственное поле #state и не меняет его прототип
        delete this.#state[key];
    }

    onSerialize<T>(key: StateKey<T>, callback: () => T) {
        this.#serializeCallbacks.set(key, callback);
    }

    serialize() {
        for (const [key, serializeState] of this.#serializeCallbacks.entries()) {
            try {
                this.#write(key, serializeState());
            } catch (error) {
                console.error(`Exception in onSerialize callback for key "${key}":`, error);
            }
        }

        return this.#serializeFn(this.#state);
    }

    #write(key: StateKey<unknown>, value: unknown) {
        if (this.has(key)) {
            if (!Reflect.set(this.#state, key, value)) {
                throw new TypeError(`Cannot update transfer state key "${key}"`);
            }
            return;
        }

        Object.defineProperty(this.#state, key, {
            value,
            enumerable: true,
            configurable: true,
            writable: true,
        });
    }
}

export const createStateKey = createTransferredStateKey;

function deserializeTransferState(script: HTMLScriptElement | undefined): TransferState {
    const content = script?.textContent;

    if (!content) {
        return {};
    }

    try {
        const state: unknown = JSON.parse(content);
        if (!state || typeof state !== 'object' || Array.isArray(state)) return {};

        return state as TransferState;
    } catch (error) {
        console.error(
            `Exception while restoring TransferState for state id "${script.id}":`,
            error,
        );
        return {};
    }
}

function serializer(state: TransferState) {
    return escapeHtml(JSON.stringify(state));
}
