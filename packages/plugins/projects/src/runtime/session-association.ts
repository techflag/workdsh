import type { Context } from '@deepseek-ai/cordis';
import type {} from '@deepseek-ai/dsh-api-session-controller';
class ApiSessionNotFound extends Error {
  readonly code = 'NOT_FOUND';
  constructor(message: string) {
    super(message);
    this.name = 'ApiSessionNotFound';
  }
}
import type { SessionEvent, SessionHeader, SessionId } from '@deepseek-ai/dsh-session';
import { assertActorContext } from 'workdsh-contracts';
import type { ActorContext, IdentityService, RuntimeBindingService, SessionOwnerBinding } from 'workdsh-contracts';
import type { ProjectTaskLink } from 'workdsh-contracts/projects';

interface SessionInspectionSnapshot {
  readonly meta: SessionHeader;
  readonly events: readonly SessionEvent[];
}

async function inspectNativeSession(ctx: Context, sessionId: SessionId, signal?: AbortSignal): Promise<SessionInspectionSnapshot> {
  signal?.throwIfAborted();
  const legacy = ctx.get('sessionController') as { inspect?: (id: SessionId, sig?: AbortSignal) => Promise<SessionInspectionSnapshot> } | undefined;
  if (typeof legacy?.inspect === 'function') return legacy.inspect(sessionId, signal);
  const query = ctx.get('sessionQuery') as {
    observeSession?: (id: SessionId, options?: { signal?: AbortSignal; projectionMode?: 'none' | 'all' }) => Promise<{
      header: SessionHeader;
      events: readonly SessionEvent[];
      [Symbol.dispose](): void;
    }>;
  } | undefined;
  if (typeof query?.observeSession === 'function') {
    let observation;
    try {
      observation = await query.observeSession(sessionId, { signal, projectionMode: 'none' });
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : undefined;
      if (code === 'SESSION_QUERY_SESSION_NOT_FOUND') throw new ApiSessionNotFound(`session "${String(sessionId)}" not found`);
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
  const live = (ctx.get('sessions') as { get?: (id: SessionId) => { header: SessionHeader; snapshotEvents(): readonly SessionEvent[] } | undefined } | undefined)?.get?.(sessionId);
  if (live) return { meta: { ...live.header }, events: [...live.snapshotEvents()] };
  const persistence = ctx.get('sessionPersistence') as {
    open?: (id: SessionId, access: 'read', options?: { signal?: AbortSignal }) => Promise<{
      header: SessionHeader;
      read(offset?: number, length?: number, options?: { signal?: AbortSignal }): Promise<{ events: readonly SessionEvent[] }>;
      close(): Promise<void>;
    }>;
  } | undefined;
  if (typeof persistence?.open === 'function') {
    let handle;
    try {
      handle = await persistence.open(sessionId, 'read', { signal });
    } catch (error) {
      if (error instanceof Error && error.name === 'SessionPersistenceNotFoundError') {
        throw new ApiSessionNotFound(`session "${String(sessionId)}" not found`);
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

const ownedBy = (owner: SessionOwnerBinding, actor: ActorContext): boolean =>
  owner.organizationId === actor.organizationId && owner.ownerPrincipalId === actor.principalId;

/** Request data cannot bind ownership. Use the Host identity and native cold read. */
export async function assertSessionAssociationAccess(ctx: Context, actor: ActorContext, sessionId: string, signal?: AbortSignal): Promise<void> {
  signal?.throwIfAborted();
  assertActorContext(actor);
  const access = ctx.get('workdshAccess') as RuntimeBindingService | undefined;
  const identity = ctx.get('workdshIdentity') as IdentityService | undefined;
  const controller = ctx.get('sessionController') as Context['sessionController'] | undefined;
  const protectedSessions = ctx.get('workdshSessionAccess') as { inspect(id: SessionId, sig?: AbortSignal): Promise<SessionInspectionSnapshot> } | undefined;
  if (!access || !identity || !controller) throw new Error('projects/session-authority-unavailable');
  const resolved = await identity.resolve({ sessionId }, signal);
  if (resolved.principalId !== actor.principalId || resolved.organizationId !== actor.organizationId
    || identity.membership(actor.organizationId, actor.principalId)?.state !== 'active') throw new Error('projects/session-access-denied');
  const prior = access.sessionOwner(sessionId);
  if (prior && !ownedBy(prior, actor)) throw new Error('projects/session-access-denied');
  if (!prior && identity.profile().organization.kind !== 'personal' && !protectedSessions) throw new Error('projects/session-access-denied');
  try {
    if (protectedSessions) await protectedSessions.inspect(sessionId as SessionId, signal);
    else await inspectNativeSession(ctx, sessionId as SessionId, signal);
  } catch (cause) { signal?.throwIfAborted(); throw new Error('projects/session-unavailable', { cause }); }
  signal?.throwIfAborted();
  const current = await identity.resolve({ sessionId }, signal);
  if (current.principalId !== actor.principalId || current.organizationId !== actor.organizationId) throw new Error('projects/session-access-denied');
  let owner = access.sessionOwner(sessionId);
  if (!owner) {
    const profile = identity.profile();
    if (profile.organization.kind !== 'personal' || profile.principalId !== actor.principalId || profile.organization.id !== actor.organizationId) throw new Error('projects/session-access-denied');
    owner = await access.bindSession(current, { sessionId }, signal);
  }
  if (!ownedBy(owner, actor)) throw new Error('projects/session-access-denied');
}

/** Canonical comparison ignores ordering of selected refs, not their revisions. */
export function sameTaskBinding(left: ProjectTaskLink, right: ProjectTaskLink): boolean {
  const canonical = (task: ProjectTaskLink): string => JSON.stringify({
    projectId: task.projectId, sessionId: task.sessionId, title: task.title,
    configRevisionId: task.configRevisionId, workItemId: task.workItemId ?? null,
    capabilities: [...(task.capabilities ?? [])].map(ref => [ref.kind, ref.id, ref.revision ?? null]).sort(),
    references: [...(task.references ?? [])].map(ref => [ref.kind, ref.id, ref.revision]).sort(),
  });
  return canonical(left) === canonical(right);
}
