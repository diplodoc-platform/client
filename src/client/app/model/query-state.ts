import {createTransferredStateKey} from '@/client/shared/libs/transfer-storage';
import type {DehydratedState} from '@/client/shared/libs/query';

export const queryStateKey = createTransferredStateKey<DehydratedState>('application.queries');
