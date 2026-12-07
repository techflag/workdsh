import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-api-session-controller';
class ApiSessionNotFound extends Error {
  readonly code = 'NOT_FOUND';
  constructor(message: string) {
    super(message);
    this.name = 'ApiSessionNotFound';
  }
}

export type NativeSessionId = NonNullable<Parameters<Context['sessionController']['create']>[0]['sessionId']>;
export interface NativeSessionHeaderLike {
  readonly id: string;
  readonly cwd?: string;
  readonly origin?: string;
}
export interface NativeSessionInspectionLike {
  readonly meta: NativeSessionHeaderLike;
  readonly events: readonly unknown[];
}
export type NativeSessionInspectFn = (sessionId: NativeSessionId, signal?: AbortSignal) => Promise<NativeSessionInspectionLike>;

export function hasNativeSessionInspector(
  ctx: Context,
  protectedSessions?: { inspect?: unknown },
  native?: { inspect?: unknown },
): boolean {
  return Boolean(
    typeof protectedSessions?.inspect === 'function' ||
    typeof native?.inspect === 'function' ||
    typeof (ctx.get('sessionQuery') as { observeSession?: unknown } | undefined)?.observeSession === 'function' ||
    typeof (ctx.get('sessions') as { get?: unknown } | undefined)?.get === 'function' ||
    typeof (ctx.get('sessionPersistence') as { open?: unknown } | undefined)?.open === 'function',
  );
}

export async function inspectNativeSessionLike(ctx: Context, sessionId: string, signal?: AbortSignal): Promise<NativeSessionInspectionLike> {
  signal?.throwIfAborted();
  const legacy = ctx.get('sessionController') as { inspect?: (id: string, sig?: AbortSignal) => Promise<NativeSessionInspectionLike> } | undefined;
  if (typeof legacy?.inspect === 'function') return legacy.inspect(sessionId, signal);
  const query = ctx.get('sessionQuery') as {
    observeSession?: (id: string, options?: { signal?: AbortSignal; projectionMode?: 'none' | 'all' }) => Promise<{
      header: NativeSessionHeaderLike;
      events: readonly unknown[];
      [Symbol.dispose](): void;
    }>;
  } | undefined;
  if (typeof query?.observeSession === 'function') {
    let observation;
    try {
      observation = await query.observeSession(sessionId, { signal, projectionMode: 'none' });
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : undefined;
      if (code === 'SESSION_QUERY_SESSION_NOT_FOUND') throw new ApiSessionNotFound(`session "${sessionId}" not found`);
      if (signal?.aborted || code === 'SESSION_QUERY_ABORTED') throw signal?.reason ?? error;
      throw error;
    }
    try {
      signal?.throwIfAborted();
      return { meta: { ...observation.header }, events: [...observation.events] };
    } finally {
      observation[Symbol.dispose]();
    }
  }
  const live = (ctx.get('sessions') as { get?: (id: string) => { header: NativeSessionHeaderLike; snapshotEvents(): readonly unknown[] } | undefined } | undefined)?.get?.(sessionId);
  if (live) return { meta: { ...live.header }, events: [...live.snapshotEvents()] };
  const persistence = ctx.get('sessionPersistence') as {
    open?: (id: string, access: 'read', options?: { signal?: AbortSignal }) => Promise<{
      header: NativeSessionHeaderLike;
      read(offset?: number, length?: number, options?: { signal?: AbortSignal }): Promise<{ events: readonly unknown[] }>;
      close(): Promise<void>;
    }>;
  } | undefined;
  if (typeof persistence?.open === 'function') {
    let handle;
    try {
      handle = await persistence.open(sessionId, 'read', { signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'SessionPersistenceNotFoundError') {
        throw new ApiSessionNotFound(`session "${sessionId}" not found`);
      }
      throw error;
    }
    try {
      const slice = await handle.read(undefined, undefined, { signal });
      signal?.throwIfAborted();
      return { meta: { ...handle.header }, events: [...slice.events] };
    } finally {
      await handle.close();
    }
  }
  throw new Error('session/inspector-unavailable');
}
