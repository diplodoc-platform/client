import {type ReactElement, isValidElement} from 'react';

import {SLOT_SYMBOL, type SlotComponent} from './slot';

export function isSlotComponent<T extends object>(type: unknown): type is SlotComponent<T> {
    // eslint-disable-next-line security/detect-object-injection -- SLOT_SYMBOL — локальный Symbol маркера React-слота
    return typeof type === 'function' && SLOT_SYMBOL in type && type[SLOT_SYMBOL] === true;
}

export function isSlotElement<T extends object>(
    value: unknown,
): value is ReactElement<T, SlotComponent<T>> {
    return isValidElement(value) && isSlotComponent(value.type);
}
