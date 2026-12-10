import {Children, type ReactNode} from 'react';

import type {SlotComponent} from './slot';
import {isSlotElement} from './utils';

export interface SlotsApi {
    get<T extends object>(slot: SlotComponent<T>): T | null;
    getAll<T extends object>(slot: SlotComponent<T>): T[];
}

export interface SlotCollector {
    api: SlotsApi;
    collect: (children?: ReactNode) => void;
}

export function createSlotCollector(): SlotCollector {
    const slots = new Map<SlotComponent<object>, object[]>();

    const collect = (children?: ReactNode): void => {
        slots.clear();

        Children.forEach(children, (child) => {
            if (isSlotElement(child)) {
                const values = slots.get(child.type) ?? [];
                values.push(child.props);
                slots.set(child.type, values);
            }
        });
    };

    const getAll = <T extends object>(slotComponent: SlotComponent<T>): T[] => {
        return (slots.get(slotComponent as SlotComponent<object>) ?? []) as T[];
    };

    const get = <T extends object>(slotComponent: SlotComponent<T>): T | null => {
        return getAll(slotComponent).at(0) ?? null;
    };

    return {api: {get, getAll}, collect};
}
