import FileSystem from '@deepseek-ai/dsh-fs';
import LocalFileSystem from '@deepseek-ai/dsh-fs-local';
export { FileSystem, LocalFileSystem };
import WorkingDirectory from '@deepseek-ai/dsh-working-directory';
export { WorkingDirectory };
import { Context } from '@deepseek-ai/cordis';
import Agents from '@deepseek-ai/dsh-agent';
import AgentLoop from '@deepseek-ai/dsh-agent-loop';
import SessionStore from '@deepseek-ai/dsh-session-store';
import PersistedSessionData from '@deepseek-ai/dsh-session-data-persisted';
import Projections from '@deepseek-ai/dsh-session-projection';
import SystemPrompt from '@deepseek-ai/dsh-system-prompt';
import RawTools from '@deepseek-ai/dsh-tools';
import * as NativeToolRegistryPlugin from '@deepseek-ai/dsh-tool-registry-native';

const Sessions = {
  name: 'workdsh-test-sessions',
  async apply(ctx) {
    await ctx.plugin(SessionStore);
    await ctx.plugin(PersistedSessionData);
  },
};
const Tools = {
  name: 'workdsh-test-tools',
  async apply(ctx) {
    await ctx.plugin(RawTools);
    await ctx.plugin(NativeToolRegistryPlugin);
  },
};
import Llm, { LlmAdapter, createMessage } from '@deepseek-ai/dsh-llm';
import Skills from '@deepseek-ai/dsh-skill';
import * as filesystem from '@deepseek-ai/dsh-skill-filesystem';
import * as skillTool from '@deepseek-ai/dsh-tool-skill';

// Deterministic test double for model I/O only. The official loop executes the tool.
export class SkillRequestAdapter extends LlmAdapter {
  callId = 'skill-probe-call';
  requests = [];
  schemas = [];
  async *stream(options) {
    this.requests.push(structuredClone(options.messages));
    this.schemas.push(structuredClone(options.tools ?? []));
    if (this.requests.length > 2) throw new Error('unexpected extra model request');
    const block = this.requests.length === 1
      ? { type: 'tool-call', id: this.callId, name: 'skill', arguments: '{"name":"sample"}' }
      : { type: 'text', text: 'Fixture finished' };
    yield { type: 'block-start', index: 0, blockType: block.type };
    yield { type: 'block-end', index: 0, block };
    yield { type: 'finish', reason: { kind: block.type === 'tool-call' ? 'tool-calls' : 'stop' } };
  }
}

export { createMessage, Context, Agents, AgentLoop, Sessions, Projections, SystemPrompt, Tools, Llm, Skills, filesystem, skillTool };
