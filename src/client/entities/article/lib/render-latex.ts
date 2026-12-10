interface LatexRuntime {
    run(options: {nodes: HTMLElement[]; throwOnError: boolean}): Promise<void>;
}

type LatexWindow = Window & {
    latexJsonp?: Array<(runtime: LatexRuntime) => void>;
};

export async function renderLatex(nodes: HTMLElement[], signal: AbortSignal): Promise<void> {
    const queue = ((window as LatexWindow).latexJsonp ??= []);
    await import('@diplodoc/latex-extension/runtime');

    const runtime = await new Promise<LatexRuntime>((resolve) => {
        queue.push(resolve);
    });
    if (!signal.aborted) {
        await runtime.run({nodes, throwOnError: false});
    }
}
