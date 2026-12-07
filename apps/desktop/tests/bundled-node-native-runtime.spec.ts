import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  prepareBundledNodeNativeRuntime,
  type BundledNodeNativeRuntimeRunResult,
} from '../scripts/bundled-node-native-runtime.mjs'

describe('bundled primary-runtime Node native addon preparation', () => {
  it('re-signs macOS bundled Node with library-validation entitlements before verifying native addon load', () => {
    const calls: Array<{ command: string; args: readonly string[]; timeout: number }> = []
    const output: string[] = []
    const runtimeRoot = '/tmp/workdsh-runtime'

    const result = prepareBundledNodeNativeRuntime(runtimeRoot, {
      platform: 'darwin',
      hostArch: 'arm64',
      targetArch: 'arm64',
      label: 'Prepared',
      entitlementsPath: '/tmp/node-runtime-entitlements.plist',
      writeStdout: text => { output.push(text) },
      run: (command, args, options): BundledNodeNativeRuntimeRunResult => {
        calls.push({ command, args, timeout: options.timeout })
        return {
          status: 0,
          stdout: command === '/usr/bin/codesign' ? '' : 'native runtime load passed\n',
        }
      },
    })

    const expectedNode = join(runtimeRoot, 'primary-runtime', 'dependencies', 'node', 'bin', 'node')
    expect(result).toEqual({
      node: expectedNode,
      stdout: 'native runtime load passed\n',
    })
    expect(output).toEqual(['native runtime load passed\n'])
    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual({
      command: '/usr/bin/codesign',
      args: [
        '--force',
        '--sign',
        '-',
        '--options',
        'runtime',
        '--entitlements',
        '/tmp/node-runtime-entitlements.plist',
        expectedNode,
      ],
      timeout: 30_000,
    })
    expect(calls[1]?.command).toBe(expectedNode)
    expect(calls[1]?.args[0]).toBe('--input-type=module')
    expect(calls[1]?.args[2]).toContain('node-addon-require-builtin')
    expect(calls[1]?.args[3]).toBe(join(runtimeRoot, 'profiles', 'workdsh', 'package.json'))
    expect(calls[1]?.timeout).toBe(30_000)
  })

  it('extends the native load timeout for Rosetta x64 verification on arm64 macOS hosts', () => {
    const timeouts: number[] = []
    prepareBundledNodeNativeRuntime('/tmp/workdsh-runtime', {
      platform: 'darwin',
      hostArch: 'arm64',
      targetArch: 'x64',
      writeStdout: () => {},
      run: (_command, _args, options) => {
        timeouts.push(options.timeout)
        return { status: 0, stdout: '' }
      },
    })
    expect(timeouts).toEqual([30_000, 120_000])
  })

  it('skips macOS code signing on Windows and verifies node.exe directly', () => {
    const commands: string[] = []
    const runtimeRoot = 'C:\\workdsh-runtime'
    const result = prepareBundledNodeNativeRuntime(runtimeRoot, {
      platform: 'win32',
      hostArch: 'x64',
      targetArch: 'x64',
      writeStdout: () => {},
      run: command => {
        commands.push(command)
        return { status: 0, stdout: 'native runtime load passed\n' }
      },
    })
    expect(commands).toEqual([join(runtimeRoot, 'primary-runtime', 'dependencies', 'node', 'bin', 'node.exe')])
    expect(result.node).toBe(commands[0])
  })

  it('fails closed when macOS code signing or native addon loading fails', () => {
    expect(() =>
      prepareBundledNodeNativeRuntime('/tmp/workdsh-runtime', {
        platform: 'darwin',
        label: 'Prepared',
        writeStdout: () => {},
        run: () => ({ status: 1, stderr: 'codesign rejected binary' }),
      }),
    ).toThrow('Prepared Node runtime signing failed: codesign rejected binary')

    expect(() =>
      prepareBundledNodeNativeRuntime('/tmp/workdsh-runtime', {
        platform: 'darwin',
        label: 'Packaged',
        writeStdout: () => {},
        run: command =>
          command === '/usr/bin/codesign'
            ? { status: 0, stdout: '' }
            : { status: 1, stderr: 'No usable prebuilt binary found' },
      }),
    ).toThrow('Packaged Node cannot load the official native plugin dependency: No usable prebuilt binary found')
  })

  it('retains both allow-jit and disable-library-validation in the shipped macOS Node entitlements', () => {
    const plist = readFileSync(
      fileURLToPath(new URL('../scripts/node-runtime-entitlements.plist', import.meta.url)),
      'utf8',
    )
    expect(plist).toContain('<key>com.apple.security.cs.allow-jit</key><true/>')
    expect(plist).toContain('<key>com.apple.security.cs.disable-library-validation</key><true/>')
  })
})
