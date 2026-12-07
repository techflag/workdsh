var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import { setTimeout as delay } from 'node:timers/promises';
/** Local D01 fixture using the official Remote service and carrier cancellation. */
let WorkdshProbe = (() => {
    let _classSuper = TypertRemoteService;
    let _instanceExtraInitializers = [];
    let _state_decorators;
    let _wait_decorators;
    return class WorkdshProbe extends _classSuper {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            _state_decorators = [Remote('state')];
            _wait_decorators = [Remote('wait')];
            __esDecorate(this, null, _state_decorators, { kind: "method", name: "state", static: false, private: false, access: { has: obj => "state" in obj, get: obj => obj.state }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _wait_decorators, { kind: "method", name: "wait", static: false, private: false, access: { has: obj => "wait" in obj, get: obj => obj.wait }, metadata: _metadata }, null, _instanceExtraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        active = (__runInitializers(this, _instanceExtraInitializers), 0);
        completed = 0;
        cancelled = 0;
        lifetime = new AbortController();
        constructor(ctx) {
            super(ctx, 'workdshProbe', { namespace: 'workdshProbe' });
            ctx.effect(() => () => this.lifetime.abort());
        }
        /** Observe actual Host cleanup independently from the client's cancellation result. */
        state() {
            return { active: this.active, completed: this.completed, cancelled: this.cancelled };
        }
        /** Bound work duration; the last signal is supplied by the official carrier. */
        async wait(milliseconds, signal) {
            if (!Number.isInteger(milliseconds) || milliseconds < 0 || milliseconds > 10000) {
                throw new RemoteError('gateway/bad-request', 'milliseconds must be an integer from 0 to 10000', {});
            }
            const combined = AbortSignal.any([signal, this.lifetime.signal]);
            combined.throwIfAborted();
            this.active++;
            try {
                await delay(milliseconds, undefined, { signal: combined });
                this.completed++;
            }
            finally {
                if (combined.aborted)
                    this.cancelled++;
                this.active--;
            }
            return this.state();
        }
    };
})();
export { WorkdshProbe };
