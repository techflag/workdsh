export interface BundledNodeNativeRuntimeRunResult {
  readonly error?: Error | undefined
  readonly status: number | null
  readonly stdout?: string | undefined
  readonly stderr?: string | undefined
}

export type BundledNodeNativeRuntimeRunner = (
  command: string,
  args: readonly string[],
  options: { readonly encoding: 'utf8'; readonly timeout: number },
) => BundledNodeNativeRuntimeRunResult

export interface PrepareBundledNodeNativeRuntimeOptions {
  readonly platform?: string | undefined
  readonly hostArch?: string | undefined
  readonly targetArch?: string | undefined
  readonly label?: string | undefined
  readonly entitlementsPath?: string | undefined
  readonly run?: BundledNodeNativeRuntimeRunner | undefined
  readonly writeStdout?: ((text: string) => void) | undefined
}

export function prepareBundledNodeNativeRuntime(
  runtimeRoot: string,
  options?: PrepareBundledNodeNativeRuntimeOptions,
): { readonly node: string; readonly stdout: string }
