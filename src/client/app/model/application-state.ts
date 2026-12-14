import {createTransferredStateKey} from '@/client/shared/libs/transfer-storage';
import type {StaticRouterHydrationData} from '@/client/shared/libs/router';
import type {Manifest} from '@/client/shared/types';

type TransferredAsset<T> = Omit<T, 'nonce'> & {useNonce?: true};

type TransferredManifest = {[Key in keyof Manifest]: TransferredAsset<Manifest[Key][number]>[]};

export const APPLICATION_STATE_ID = 'diplodoc-app-state';
export const routerStateKey =
    createTransferredStateKey<StaticRouterHydrationData>('application.router');
export const manifestStateKey =
    createTransferredStateKey<TransferredManifest>('application.manifest');

function omitAssetNonce<T extends {nonce?: string}>({nonce, ...asset}: T): TransferredAsset<T> {
    return nonce === undefined ? asset : {...asset, useNonce: true};
}

export function transferManifest(manifest: Manifest): TransferredManifest {
    return {
        styles: manifest.styles.map(omitAssetNonce),
        preload: manifest.preload.map(omitAssetNonce),
        headScripts: manifest.headScripts.map(omitAssetNonce),
        bodyScripts: manifest.bodyScripts.map(omitAssetNonce),
    };
}

export function restoreManifest(
    manifest: TransferredManifest | undefined,
    nonce: string | undefined,
): Manifest | undefined {
    if (!manifest) return undefined;

    function restoreAssetNonce<T extends {useNonce?: true}>({useNonce, ...asset}: T) {
        // Browsers hide the nonce attribute under CSP while retaining its DOM property.
        return useNonce && nonce ? {...asset, nonce, suppressHydrationWarning: true} : asset;
    }

    return {
        styles: manifest.styles.map(restoreAssetNonce),
        preload: manifest.preload.map(restoreAssetNonce),
        headScripts: manifest.headScripts.map(restoreAssetNonce),
        bodyScripts: manifest.bodyScripts.map(restoreAssetNonce),
    };
}
