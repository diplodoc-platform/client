import type {FC} from 'react';

export const SLOT_SYMBOL: unique symbol = Symbol('slot');

export interface SlotComponent<T extends object = object> extends FC<T> {
    [SLOT_SYMBOL]: true;
}

export function slot<T extends object>(name?: string): SlotComponent<T> {
    const Slot: SlotComponent<T> = () => null;

    // eslint-disable-next-line security/detect-object-injection -- SLOT_SYMBOL — локальный Symbol маркера React-слота
    Slot[SLOT_SYMBOL] = true;

    if (name) {
        Slot.displayName = `Slot(${name})`;
    }

    return Slot;
}
