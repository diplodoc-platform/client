import {createTransferredStateKey} from '@/client/shared/libs/transfer-storage';
import type {Manifest} from '@/client/shared/types';

export const APPLICATION_STATE_ID = 'diplodoc-app-state';
export const manifestStateKey = createTransferredStateKey<Manifest>('application.manifest');
