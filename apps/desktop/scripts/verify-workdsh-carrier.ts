/** Verify that the Electron carrier contains no second Harness runtime. */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractFile, listPackage } from '@electron/asar'
import { DSH_VERSION, OFFICIAL_PNPM_VERSION } from './runtime-version.mjs'
import { ENTERPRISE_PACKAGES, PRODUCT_PACKAGES, RELEASE_PACKAGES } from './workdsh-package-boundary.mjs'
import { verifyBuiltPackageExports, verifyDefaultComposition, verifyDefaultProfile, verifyInstalledDshVersions, verifyOfficialWebPackages, verifyProfileRelease, verifyReleaseArchives } from './verify-profile-release.mjs'
import { parseDeploymentConfig } from '../src/deployment-config.ts'
import { verifyNativeWorkbenchFrame } from '../../../scripts/native-workbench-frame-patch.mjs'
import { prepareBundledNodeNativeRuntime } from './bundled-node-native-runtime.mjs'
import {verifyOfficialRuntimeProvenance} from './official-runtime-provenance.mjs'

interface PackContext {
  appOutDir: string
  electronPlatformName: string
  arch: number
  packager: { appInfo: { productFilename: string } }
}

export function normalizeAsarEntry(entry: string): string {
  return entry.replaceAll('\\', '/').replace(/^\//u, '')
}

/** Read final copied package entries, including public SDK declarations. A
 * valid source archive cannot prove that extraResources retained its exports. */
export function verifyPackagedOwnedExports(profile: string, names: readonly string[] = RELEASE_PACKAGES): void {
  for (const name of names) {
    const directory = join(profile, 'node_modules', name)
    const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')) as { name?: string; exports?: unknown }
    if (manifest.name !== name) throw new Error('Packaged export inventory names another package: ' + name)
    verifyBuiltPackageExports(manifest, directory)
  }
}

export async function afterPack(context: PackContext): Promise<void> {
  if (context.electronPlatformName === 'darwin') {
    const plist = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, 'Contents', 'Info.plist')
    const nativeRole = spawnSync('/usr/libexec/PlistBuddy', ['-c', 'Print :LSUIElement', plist], { encoding: 'utf8' })
    if (nativeRole.status !== 0 || nativeRole.stdout.trim() !== 'true') throw new Error('macOS carrier must start as a native UIElement before browser worker JavaScript runs')
  }
  const resources = context.electronPlatformName === 'darwin'
    ? join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, 'Contents', 'Resources')
    : join(context.appOutDir, 'resources')
  const archive = join(resources, 'app.asar')
  const packagedDeployment = readFileSync(join(resources, 'workdsh-config.json'))
  const generatedDeployment = readFileSync(fileURLToPath(new URL('../build/deployment/workdsh-config.json', import.meta.url)))
  parseDeploymentConfig(JSON.parse(packagedDeployment.toString('utf8')) as unknown)
  if (!packagedDeployment.equals(generatedDeployment)) throw new Error('Packaged deployment configuration differs from this build')
  if (!existsSync(archive)) throw new Error(`Missing Electron carrier: ${archive}`)
  const entries = listPackage(archive, { isPack: false }).map(normalizeAsarEntry)
  if (!entries.includes('lib/workdsh-main.js')) throw new Error('Electron carrier has no WorkDSH entry point')
  if (!entries.includes('lib/connection-preload.cjs')) throw new Error('Electron carrier has no isolated connection preload')
  if (entries.some(entry => entry.startsWith('node_modules/'))) {
    throw new Error('Electron carrier contains duplicate node_modules; Harness must come only from the bundled Profile')
  }
  const manifest = JSON.parse(extractFile(archive, 'package.json').toString('utf8')) as {
    main?: string
    dependencies?: Record<string, string>
  }
  if (manifest.main !== 'lib/workdsh-main.js' || Object.keys(manifest.dependencies ?? {}).length > 0) {
    throw new Error('Electron carrier must declare only the WorkDSH entry point, without runtime dependencies')
  }

  const runtime = join(resources, 'workdsh-runtime')
  if (existsSync(join(runtime, 'node'))) {
    throw new Error('Desktop contains a duplicate Node runtime outside the official primary runtime')
  }
  const primary = JSON.parse(readFileSync(join(runtime, 'primary-runtime', 'runtime.json'), 'utf8')) as {
    desktopVersion?: string
    pnpm?: string
    arch?: string
  }
  const expectedArch=context.arch===1?'x64':context.arch===3?'arm64':undefined
  if(!expectedArch||!['darwin','win32'].includes(context.electronPlatformName))throw Error('Unsupported packaged binary resource target')
  const binaryTarget=`${context.electronPlatformName==='darwin'?'mac':'win'}-${expectedArch}`
  verifyOfficialRuntimeProvenance(join(runtime,'primary-runtime'),binaryTarget)
  const profile = join(runtime, 'profiles', 'workdsh')
  // Inspect copied Resources bytes: a preparation log or receipt cannot prove
  // that the official Conversation frame actually reached this installer.
  await verifyNativeWorkbenchFrame(profile)
  const cache = join(runtime, 'package-cache')
  const release = JSON.parse(readFileSync(join(cache, 'release-manifest.json'), 'utf8')) as {
    packages: Array<{ name: string; version: string; filename: string; sha256: string }>
  }
  verifyProfileRelease(release, DSH_VERSION, RELEASE_PACKAGES)
  verifyPackagedOwnedExports(profile, release.packages.map(item => item.name))
  verifyReleaseArchives(release, cache)
  verifyOfficialWebPackages(release, profile)
  const profileManifest = JSON.parse(readFileSync(join(profile, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>
    optionalDependencies?: Record<string, string>
    dsh?: { profile?: { bundles?: string[] } }
  }
  verifyDefaultProfile(profileManifest)
  const installation = JSON.parse(readFileSync(join(profile, 'profile-installation.json'), 'utf8')) as { dependencies?: Record<string, string>; peerDependencies?: Record<string, string>; optionalDependencies?: Record<string, string> }
  if (JSON.stringify(installation.dependencies) !== JSON.stringify(profileManifest.dependencies) || installation.optionalDependencies !== undefined) {
    throw new Error('Installation anchor is not derived from the one default Profile manifest')
  }
  for (const name of Object.keys(profileManifest.optionalDependencies ?? {})) {
    const version = JSON.parse(readFileSync(join(profile, 'node_modules', name, 'package.json'), 'utf8')).version as string
    if (installation.peerDependencies?.[name] !== version) throw new Error('Installation infrastructure/enterprise peer differs from installed archive: ' + name)
  }
  const productPackages = new Set(PRODUCT_PACKAGES)
  const selected = profileManifest.dsh?.profile?.bundles ?? []
  const selectedWorkdsh = selected.filter(name => name.startsWith('workdsh-'))
  const directWorkdsh = Object.keys(profileManifest.dependencies ?? {}).filter(name => name.startsWith('workdsh-'))
  if (selectedWorkdsh.length !== productPackages.size || selectedWorkdsh.some(name => !productPackages.has(name))) {
    throw new Error(`Desktop must select exactly ${productPackages.size} WorkDSH product bundles, found ${selectedWorkdsh.join(', ')}`)
  }
  if (directWorkdsh.length !== productPackages.size || directWorkdsh.some(name => !productPackages.has(name))) {
    throw new Error(`Desktop must directly install exactly ${productPackages.size} WorkDSH product bundles, found ${directWorkdsh.join(', ')}`)
  }
  const lockfile = readFileSync(join(profile, 'pnpm-lock.yaml'), 'utf8')
  for (const item of release.packages) {
    if (!existsSync(join(cache, item.filename))) throw new Error(`Bundled plugin archive is missing: ${item.filename}`)
    const installed = JSON.parse(readFileSync(join(profile, 'node_modules', item.name, 'package.json'), 'utf8')) as { version?: string; exports?: Record<string, unknown>; peerDependencies?: Record<string, string> }
    if (installed.version !== item.version) throw new Error(`Bundled owned version mismatch: ${item.name}`)
    if (!productPackages.has(item.name) && Object.hasOwn(profileManifest.dependencies ?? {}, item.name)) {
      throw new Error(`Internal WorkDSH service is a direct product dependency: ${item.name}`)
    }
    const dependencies = productPackages.has(item.name) ? profileManifest.dependencies : profileManifest.optionalDependencies
    if (dependencies?.[item.name]?.replaceAll('\\', '/') !== `file:../../package-cache/${item.filename}`) {
      throw new Error(`Bundled ${item.name} must use a portable archive path in its expected dependency section`)
    }
    if (ENTERPRISE_PACKAGES.includes(item.name) && (!installed.exports?.['./desktop'] || installed.peerDependencies?.['@deepseek-ai/dsh'] !== DSH_VERSION)) {
      throw new Error(`Shipped ${item.name} has no compatible Desktop enterprise entry`)
    }
  }
  const patch = readFileSync(join(profile, 'cordis.patch.yml'), 'utf8')
  verifyDefaultComposition(patch)
  for (const name of release.packages.map(item => item.name).filter(name => !productPackages.has(name) && !ENTERPRISE_PACKAGES.includes(name))) {
    if (['workdsh-contracts', 'workdsh-ui', 'workdsh-provider-browser-session'].includes(name)) continue // inserted by the bundle patch
    if (!patch.includes(`name: ${name}`)) throw new Error(`Internal WorkDSH service is missing from Profile patch: ${name}`)
  }
  if (/file:(?:\/|[a-z]:)/iu.test(lockfile)) {
    throw new Error('Bundled plugin lockfile contains a build-machine path')
  }
  const packages = join(runtime, 'profiles', 'workdsh', 'node_modules', '@deepseek-ai')
  const names = readdirSync(packages).filter(name => name === 'dsh' || name.startsWith('dsh-'))
  const instances = verifyInstalledDshVersions(profile, DSH_VERSION)
  // Official release binaries carry the upstream signing identity. The owned
  // package must permit separately published native plugin dependencies; final
  // Developer ID signing, when requested, follows this afterPack check.
  const { node } = prepareBundledNodeNativeRuntime(runtime, {
    platform: context.electronPlatformName,
    hostArch: process.arch,
    targetArch: expectedArch,
    label: 'Packaged',
  })
  const pnpm = join(runtime, 'primary-runtime', 'dependencies', 'pnpm', 'bin', 'pnpm.cjs')
  if (primary.pnpm !== OFFICIAL_PNPM_VERSION || !existsSync(pnpm)) throw new Error('Packaged official pnpm CLI is missing or has another version')
  const packageManager = spawnSync(node, [pnpm, '--version'], { encoding: 'utf8', timeout: 30_000 })
  if (packageManager.error || packageManager.status !== 0 || packageManager.stdout.trim() !== primary.pnpm) {
    throw new Error('Packaged official pnpm JavaScript CLI cannot run with its bundled Node')
  }
  const inventoryCheck = fileURLToPath(new URL('./verify-product-plugin-inventory.mjs', import.meta.url))
  const inventory = spawnSync(node, [inventoryCheck, runtime], {
    encoding: 'utf8',
    timeout: 120_000,
  })
  if (inventory.error || inventory.status !== 0) {
    throw new Error(`Packaged WorkDSH plugin inventory check failed: ${String(inventory.error ?? inventory.stderr)}`)
  }
  process.stdout.write(inventory.stdout)
  const hostCheck = fileURLToPath(new URL('./verify-installation-anchor.mjs', import.meta.url))
  const host = spawnSync(node, [hostCheck, runtime], { encoding: 'utf8', timeout: 150_000, maxBuffer: 1024 * 1024 })
  if (host.error || host.status !== 0) throw new Error('Packaged full Host startup check failed: ' + String(host.error ?? host.stderr + host.stdout))
  process.stdout.write(host.stdout)
  console.log(`Verified thin Electron carrier and ${names.length} root / ${instances} total Harness ${DSH_VERSION} package instances`)
}

export default afterPack
