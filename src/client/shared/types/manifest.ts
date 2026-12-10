import type {LinkHTMLAttributes, ScriptHTMLAttributes} from 'react';

export type LinkProps = LinkHTMLAttributes<HTMLLinkElement>;
export type ScriptProps = ScriptHTMLAttributes<HTMLScriptElement>;

export interface Manifest {
    styles: LinkProps[];
    preload: LinkProps[];
    headScripts: ScriptProps[];
    bodyScripts: ScriptProps[];
}
