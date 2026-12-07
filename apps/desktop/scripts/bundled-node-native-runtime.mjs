import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const NATIVE_ADDON_CHECK = "import { createRequire } from 'node:module'; const root = createRequire(process.argv[1]); createRequire(root.resolve('@deepseek-ai/cordis-plugin-loader'))('node-addon-require-builtin'); console.log('native runtime load passed')"

/**
 * Permit separately published native plugin addons on macOS and verify that
 * the bundled primary-runtime Node binary loads the official native loader dependency.
 */
export function prepareBundledNodeNativeRuntime(runtimeRoot, options = {}) {
  const {
    platform = process.platform,
    hostArch = process.arch,
    targetArch = process.arch,
    label = 'Bundled',
    entitlementsPath = fileURLToPath(new URL('./node-runtime-entitlements.plist', import.meta.url)),
    run = spawnSync,
    writeStdout = text => { process.stdout.write(text) },
  } = options
  const node = join(
    runtimeRoot,
    'primary-runtime',
    'dependencies',
    'node',
    'bin',
    platform === 'win32' ? 'node.exe' : 'node',
  )
  const profileManifest = join(runtimeRoot, 'profiles', 'workdsh', 'package.json')

  if (platform === 'darwin') {
    const signed = run(
      '/usr/bin/codesign',
      ['--force', '--sign', '-', '--options', 'runtime', '--entitlements', entitlementsPath, node],
      { encoding: 'utf8', timeout: 30_000 },
    )
    if (signed.error || signed.status !== 0) {
      throw new Error(`${label} Node runtime signing failed: ${String(signed.error ?? signed.stderr)}`)
    }
  }

  const emulatedMac = platform === 'darwin' && targetArch === 'x64' && hostArch === 'arm64'
  const native = run(
    node,
    ['--input-type=module', '-e', NATIVE_ADDON_CHECK, profileManifest],
    { encoding: 'utf8', timeout: emulatedMac ? 120_000 : 30_000 },
  )
  if (native.error || native.status !== 0) {
    throw new Error(`${label} Node cannot load the official native plugin dependency: ${String(native.error ?? native.stderr)}`)
  }
  if (native.stdout) writeStdout(native.stdout)
  return { node, stdout: native.stdout ?? '' }
}
