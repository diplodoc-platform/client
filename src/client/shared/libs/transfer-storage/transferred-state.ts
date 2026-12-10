declare const transferredStateKeyType: unique symbol;

export type TransferredStateKey<T> = string & {
    readonly [transferredStateKeyType]?: T;
};

export interface TransferredState {
    get<T>(key: TransferredStateKey<T>): T | undefined;
    get<T>(key: TransferredStateKey<T>, defaultValue: T): T;
    set<T>(key: TransferredStateKey<T>, value: T): void;
}

export function createTransferredStateKey<T>(key: string): TransferredStateKey<T> {
    return key as TransferredStateKey<T>;
}
