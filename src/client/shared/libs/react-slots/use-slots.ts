import {type ReactNode, useState} from 'react';

import {type SlotsApi, createSlotCollector} from './slot-collector';

export interface UseSlotsProps {
    children?: ReactNode;
}

export function useSlots(props: UseSlotsProps): SlotsApi {
    const [collector] = useState(() => createSlotCollector());

    collector.collect(props.children);

    return collector.api;
}
