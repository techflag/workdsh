import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import type { PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { LibraryEditorHandle, LibraryEditorRegistry, LibraryOriginalPreviewInput, LibraryOriginalPreviewRegistry } from 'workdsh-contracts/library';
import type { LibraryClient } from './management.js';

type Params = { assetId?: string; revisionId?: string; name?: string; kind?: string };
type Props = PropsRuntime<'sidebar.right.pane.tab'> & { management: LibraryClient; previewRegistry: LibraryOriginalPreviewRegistry; editorRegistry: LibraryEditorRegistry };

/** 在线编辑上限：整份文件进浏览器内存，保存时再复制一份用于写回。 */
const MAX_EDIT_BYTES = 25 * 1024 * 1024;
const EDITABLE = new Set(['docx', 'xlsx', 'pptx']);

export function LibraryReferencePage({ management, previewRegistry, editorRegistry, useTabInfo }: Props) {
  const info = useTabInfo();
  const params = info.tab.navigation.params as Params | undefined;
  const [html, setHtml] = useState('');
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [office, setOffice] = useState<LibraryOriginalPreviewInput>();
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [writing, setWriting] = useState<'save' | 'exit' | null>(null);
  const [saveNote, setSaveNote] = useState('');
  const [saveError, setSaveError] = useState('');
  const [editorHost, setEditorHost] = useState<HTMLDivElement | null>(null);
  const officeHost = useRef<HTMLDivElement>(null);
  const editorRef = useRef<LibraryEditorHandle | null>(null);
  const baseRef = useRef<{ revisionId: string; bytes: Uint8Array } | null>(null);
  const kind = params?.kind ?? '';
  // 编辑能力由编辑类插件注入，可能晚于资料库加载：订阅注册表变更，按钮随能力出现。
  const editable = React.useSyncExternalStore(
    listener => editorRegistry.subscribe(listener),
    () => editorRegistry.canEdit(kind as never),
    () => false,
  );
  useEffect(() => {
    setHtml(''); setText(''); setOffice(undefined); setError('');
    setSaveNote(''); setSaveError(''); setEditing(false); baseRef.current = null;
    setUrl(old => { if (old) URL.revokeObjectURL(old); return ''; });
    if (!params?.assetId || !params.revisionId) { setError('资料引用不完整。'); return; }
    let active = true;
    const run = async () => {
      try {
        if (params.kind === 'html' || params.kind === 'pdf' || params.kind === 'docx' || params.kind === 'pptx' || params.kind === 'xlsx') {
          const bytes = await management.readOriginal(params.assetId!, params.revisionId);
          if (!active) return;
          if (params.kind === 'html') setHtml(new TextDecoder().decode(bytes));
          else if (params.kind === 'pdf') setUrl(URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' })));
          else setOffice({ name: params.name ?? '资料', kind: params.kind, bytes } as LibraryOriginalPreviewInput);
        } else setText(await management.readText(params.assetId!, params.revisionId));
      } catch (cause) { if (active) setError(cause instanceof Error ? cause.message : '资料读取失败。'); }
    };
    void run();
    return () => { active = false; };
  }, [management, params?.assetId, params?.revisionId, params?.kind, params?.name, info.tab.navigation.revision]);
  useEffect(() => {
    if (!office || !officeHost.current) return;
    let dispose = () => {};
    let active = true;
    void previewRegistry.mount(officeHost.current, office).then(next => { if (active) dispose = next; else next(); }).catch(cause => setError(cause instanceof Error ? cause.message : '原件预览失败。'));
    return () => { active = false; dispose(); };
  }, [office, previewRegistry]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  // 编辑器挂载：只把字节与文件名交给编辑类插件，资料库自己不做文档解析。
  useEffect(() => {
    const base = baseRef.current;
    if (!editing || !editorHost || !base) return undefined;
    const target = editorHost;
    let cancelled = false;
    const mount = async () => {
      try {
        const handle = await editorRegistry.mount(target, { assetId: params!.assetId!, revisionId: base.revisionId, name: params!.name ?? '资料', kind: kind as never, bytes: base.bytes });
        if (cancelled) { handle.dispose(); target.replaceChildren(); return; }
        editorRef.current = handle;
      } catch (cause) {
        if (cancelled) return;
        setEditing(false);
        setError(cause instanceof Error ? cause.message : '打开在线编辑失败。');
      }
    };
    void mount();
    return () => { cancelled = true; editorRef.current?.dispose(); editorRef.current = null; target.replaceChildren(); };
  }, [editing, editorHost, editorRegistry, params?.assetId, params?.name, kind]);
  useEffect(() => () => { baseRef.current = null; }, [params?.assetId]);

  /** 打开编辑器前重新取当前修订：并发基线必须是服务端此刻的 currentRevisionId。 */
  const openEditor = async () => {
    if (!params?.assetId) { setError('资料引用不完整。'); return; }
    setError(''); setSaveNote(''); setSaveError(''); setOpening(true);
    try {
      const rows = await management.list();
      const entry = rows.find(row => row.asset?.id === params.assetId) ?? (await findEntry(management, params.assetId));
      if (!entry?.asset || !entry.revision) throw new Error('该资料不是可编辑文档。');
      if (entry.asset.byteLength > MAX_EDIT_BYTES) throw new Error('资料较大，暂不支持在线编辑，请下载后处理。');
      const bytes = await management.readOriginal(params.assetId);
      baseRef.current = { revisionId: entry.revision.id, bytes };
      setEditing(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '打开在线编辑失败。'); }
    finally { setOpening(false); }
  };

  /** 写回资料库：追加新修订，成功后把基线推进到新修订以支持连续保存。 */
  const commit = async (bytes: Uint8Array) => {
    const base = baseRef.current;
    if (!base) throw new Error('缺少编辑基线，请重新打开资料。');
    const entry = await management.appendRevision(params!.assetId!, bytes, base.revisionId);
    if (entry.revision) baseRef.current = { ...base, revisionId: entry.revision.id };
    // 写回成功才推进编辑器基线：否则退出编辑会再追加一条同内容修订。
    if (entry.revision) editorRef.current?.acknowledge?.();
    setSaveNote(entry.revision ? `已保存为第 ${entry.revision.number} 版。` : '已保存。');
  };
  const save = async () => {
    const handle = editorRef.current;
    if (!handle || writing) return;
    setWriting('save'); setSaveError(''); setSaveNote('');
    try {
      const bytes = await handle.save();
      if (!bytes) { setSaveNote('没有需要保存的修改。'); return; }
      await commit(bytes);
    } catch (cause) { setSaveError(cause instanceof Error ? cause.message : '保存失败。'); }
    finally { setWriting(null); }
  };
  /** 退出时先尝试写回；保存失败就留在编辑器里，不静默丢弃修改。 */
  const exitEditor = async () => {
    const handle = editorRef.current;
    if (writing) return;
    setSaveError('');
    if (handle) {
      setWriting('exit');
      try { const bytes = await handle.save(); if (bytes) await commit(bytes); }
      catch (cause) { setSaveError(cause instanceof Error ? cause.message : '保存失败。'); setWriting(null); return; }
      setWriting(null);
    }
    setEditing(false); setSaveNote(''); setSaveError(''); baseRef.current = null;
  };

  const busyEditing = writing !== null;
  return <section style={{ height: '100%', display: 'flex', flexDirection: 'column', background: '#111214', color: '#eee' }}>
    <header style={{ padding: '12px 16px', borderBottom: '1px solid #ffffff18', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 12 }}>
      <span style={{ flex: 1 }}>{params?.name ?? '资料预览'}</span>
      {editable && !editing ? <button onClick={() => void openEditor()} disabled={opening}>{opening ? '打开中…' : '在线编辑'}</button> : null}
    </header>
    {editing ? <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 16px', borderBottom: '1px solid #ffffff18' }}>
        <span role="status" style={{ flex: 1, color: saveError ? '#ff7b7b' : '#aaa', fontSize: 13 }}>{saveError || saveNote || '编辑中的修改需保存才会写回资料库。'}</span>
        <button onClick={() => void save()} disabled={busyEditing}>{writing === 'save' ? '保存中…' : '保存到资料库'}</button>
        <button onClick={() => void exitEditor()} disabled={busyEditing}>{writing === 'exit' ? '退出中…' : '退出编辑'}</button>
      </div>
      <div ref={setEditorHost} style={{ flex: 1, minHeight: 0 }} />
    </div> : <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>{error ? <div style={{ padding: 24, color: '#ff7b7b' }}>{error}</div> : html ? <iframe title={params?.name} sandbox="allow-scripts" srcDoc={isolateHtml(html)} style={{ width: '100%', height: '100%', border: 0, background: '#fff' }} /> : url ? <iframe title={params?.name} src={url} style={{ width: '100%', height: '100%', border: 0 }} /> : office ? <div ref={officeHost} style={{ height: '100%' }} /> : text ? <pre style={{ margin: 0, padding: 24, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', fontFamily: 'inherit', lineHeight: 1.7 }}>{text}</pre> : <div style={{ padding: 24, color: '#999' }}>正在读取资料…</div>}</div>}
  </section>;
}

async function findEntry(management: LibraryClient, assetId: string) {
  const walk = async (parentId?: string): Promise<import('workdsh-contracts/library').LibraryTreeEntry | undefined> => {
    for (const row of await management.list(parentId)) {
      if (row.asset?.id === assetId) return row;
      if (row.kind === 'folder') { const found = await walk(row.id); if (found) return found; }
    }
    return undefined;
  };
  return walk();
}

function isolateHtml(source: string) {
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; media-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; frame-src 'none';">`;
  return /<head(?:\s[^>]*)?>/i.test(source) ? source.replace(/<head(?:\s[^>]*)?>/i, match => `${match}${policy}`) : `${policy}${source}`;
}
