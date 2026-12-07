import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
declare module '@deepseek-ai/cordis' {
    interface Context {
        workdshProbe: WorkdshProbe;
    }
}
/** Diagnostic counters only; no user, session or business data. */
export interface ProbeState {
    readonly active: number;
    readonly completed: number;
    readonly cancelled: number;
}
/** Local D01 fixture using the official Remote service and carrier cancellation. */
export declare class WorkdshProbe extends TypertRemoteService {
    private active;
    private completed;
    private cancelled;
    private readonly lifetime;
    constructor(ctx: Context);
    /** Observe actual Host cleanup independently from the client's cancellation result. */
    state(): ProbeState;
    /** Bound work duration; the last signal is supplied by the official carrier. */
    wait(milliseconds: number, signal: AbortSignal): Promise<ProbeState>;
}
