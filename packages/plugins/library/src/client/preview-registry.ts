import type { LibraryAssetKind, LibraryEditorHandle, LibraryEditorInput, LibraryEditorMount, LibraryEditorRegistry, LibraryOriginalPreviewInput, LibraryOriginalPreviewRegistry } from 'workdsh-contracts/library';

export function createLibraryPreviewRegistry(): LibraryOriginalPreviewRegistry {
  const handlers = new Map<LibraryOriginalPreviewInput['kind'], (target: HTMLElement, input: LibraryOriginalPreviewInput) => void | (() => void) | Promise<void | (() => void)>>();
  const listeners = new Set<() => void>(); let revision = 0;
  const changed = () => { revision += 1; for (const listener of listeners) listener(); };
  return {
    register(kinds, mount) { for (const kind of kinds) handlers.set(kind, mount); changed(); return () => { for (const kind of kinds) if (handlers.get(kind) === mount) handlers.delete(kind); changed(); }; },
    canOpen(kind: LibraryAssetKind) { return kind === 'docx' || kind === 'pptx' || kind === 'xlsx' ? handlers.has(kind) : false; },
    async mount(target, input) { const handler = handlers.get(input.kind); if (!handler) throw new Error('library/preview-unavailable'); return (await handler(target, input)) ?? (() => undefined); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getRevision() { return revision; },
  };
}

/** 在线编辑注册表：编辑类插件（如 Office）按资产种类贡献可保存的编辑器，资料库不 import 其内部实现。 */
export function createLibraryEditorRegistry(): LibraryEditorRegistry {
  const handlers = new Map<LibraryEditorInput['kind'], LibraryEditorMount>();
  const listeners = new Set<() => void>(); let revision = 0;
  const changed = () => { revision += 1; for (const listener of listeners) listener(); };
  const editable = (kind: LibraryAssetKind): kind is LibraryEditorInput['kind'] => kind === 'docx' || kind === 'pptx' || kind === 'xlsx';
  return {
    register(kinds, mount) { for (const kind of kinds) handlers.set(kind, mount); changed(); return () => { for (const kind of kinds) if (handlers.get(kind) === mount) handlers.delete(kind); changed(); }; },
    canEdit(kind: LibraryAssetKind) { return editable(kind) && handlers.has(kind); },
    async mount(target, input): Promise<LibraryEditorHandle> { const handler = handlers.get(input.kind); if (!handler) throw new Error('library/editor-unavailable'); return handler(target, input); },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    getRevision() { return revision; },
  };
}
