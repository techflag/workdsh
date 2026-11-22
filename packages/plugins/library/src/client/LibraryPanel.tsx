import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { InjectFace, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots';
import type { LibraryAsset, LibraryAssetKind, LibraryDraft, LibraryEditorHandle, LibraryEditorRegistry, LibraryOriginalPreviewInput, LibraryOriginalPreviewRegistry, LibrarySearchHit, LibraryTreeEntry } from 'workdsh-contracts/library';
import { Modal } from 'workdsh-ui';
import type { LibraryClient } from './management.js';
import { libraryCss } from './styles.js';

type Props = PropsRuntime<'main'> & InjectFace<{ management: LibraryClient; previewRegistry: LibraryOriginalPreviewRegistry; editorRegistry: LibraryEditorRegistry; toggleNavigation: () => void; startConversation: (entry: LibraryTreeEntry) => Promise<void> }>;
/** 在线编辑上限：整份文件进浏览器内存，保存时再复制一份用于写回。 */
const MAX_EDIT_BYTES = 25 * 1024 * 1024;
/** 资料库不自己解析文档：能在线编辑的种类由编辑类插件（Office）注册决定。 */
const EDITABLE_KINDS = new Set<LibraryAssetKind>(['docx', 'xlsx', 'pptx']);
type TreeRow = LibraryTreeEntry & { children?: TreeRow[] };
type MenuState = { entry?: LibraryTreeEntry; x: number; y: number; create?: boolean; parentId?: string };
type View = 'library' | 'search' | 'recent' | 'outputs';
type FolderTarget = { id?: string; label: string };
type ActionDialog = { kind: 'create-markdown' | 'create-text' | 'create-folder'; parentId?: string; value: string } | { kind: 'rename' | 'remove' | 'status'; entry: LibraryTreeEntry; value: string };

const icon = (entry: LibraryTreeEntry) => entry.kind === 'folder' ? '📁' : entry.asset?.kind === 'pdf' ? 'PDF' : entry.asset?.kind === 'docx' ? 'W' : entry.asset?.kind === 'pptx' ? 'P' : entry.asset?.kind === 'xlsx' ? 'X' : entry.asset?.kind === 'html' ? '</>' : entry.asset?.kind === 'text' ? 'T' : 'M';

export function LibraryPanel({ management, previewRegistry, editorRegistry, toggleNavigation, startConversation }: Props) {
  const [tree, setTree] = useState<readonly TreeRow[]>([]);
  const [selected, setSelected] = useState<LibraryTreeEntry>();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [view, setView] = useState<View>('library');
  const [query, setQuery] = useState('');
  const [searchKind, setSearchKind] = useState<LibraryAssetKind | ''>('');
  const [searchSource, setSearchSource] = useState<LibraryAsset['source'] | ''>('');
  const [searchAfter, setSearchAfter] = useState('');
  const [hits, setHits] = useState<readonly LibrarySearchHit[]>([]);
  const [content, setContent] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [officePreview, setOfficePreview] = useState<LibraryOriginalPreviewInput>();
  const [htmlPreview, setHtmlPreview] = useState('');
  const [draft, setDraft] = useState<LibraryDraft>();
  const [draftContent, setDraftContent] = useState('');
  const [menu, setMenu] = useState<MenuState>();
  const [moving, setMoving] = useState<LibraryTreeEntry>();
  const [dialog, setDialog] = useState<ActionDialog>();
  const [folderTargets, setFolderTargets] = useState<readonly FolderTarget[]>([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [editing, setEditing] = useState(false);
  const [opening, setOpening] = useState(false);
  const [writing, setWriting] = useState<'save' | 'exit' | null>(null);
  const [saveNote, setSaveNote] = useState('');
  const [saveError, setSaveError] = useState('');
  const [editorHost, setEditorHost] = useState<HTMLDivElement | null>(null);
  const upload = useRef<HTMLInputElement>(null);
  const uploadParent = useRef<string | undefined>(undefined);
  const officeHost = useRef<HTMLDivElement>(null);
  const editorRef = useRef<LibraryEditorHandle | null>(null);
  const baseRef = useRef<{ revisionId: string; bytes: Uint8Array } | null>(null);
  // 编辑能力由编辑类插件注入，可能晚于资料库加载：订阅注册表变更，按钮随能力出现。
  const canEdit = React.useSyncExternalStore(
    listener => editorRegistry.subscribe(listener),
    () => selected?.asset?.status !== 'disabled' && Boolean(selected?.asset && EDITABLE_KINDS.has(selected.asset.kind) && editorRegistry.canEdit(selected.asset.kind)),
    () => false,
  );

  const clearOriginal = useCallback(() => setOriginalUrl(old => { if (old) URL.revokeObjectURL(old); return ''; }), []);
  const closeEditor = useCallback(() => { editorRef.current?.dispose(); editorRef.current = null; baseRef.current = null; setEditing(false); setSaveNote(''); setSaveError(''); }, []);
  useEffect(() => () => { if (originalUrl) URL.revokeObjectURL(originalUrl); }, [originalUrl]);
  useEffect(() => () => { editorRef.current?.dispose(); editorRef.current = null; baseRef.current = null; }, []);
  useEffect(() => { const close = () => setMenu(undefined); window.addEventListener('click', close); return () => window.removeEventListener('click', close); }, []);
  // 预览只在非编辑态挂载：编辑容器与预览容器若共用 DOM 节点，命令式挂载的内容会串台。
  useEffect(() => { if (editing || !officePreview || !officeHost.current) return; let dispose: () => void = () => {}; let cancelled = false; void previewRegistry.mount(officeHost.current, officePreview).then(next => { if (cancelled) next(); else dispose = next; }).catch(cause => setError(cause instanceof Error ? cause.message : '原件预览失败。')); return () => { cancelled = true; dispose(); }; }, [editing, officePreview, previewRegistry]);
  // 编辑器挂载：只把字节与文件名交给编辑类插件，资料库自己不做文档解析。
  useEffect(() => {
    const base = baseRef.current;
    if (!editing || !editorHost || !base || !selected?.asset) return undefined;
    const target = editorHost;
    const kind = selected.asset.kind;
    let cancelled = false;
    const mount = async () => {
      try {
        const handle = await editorRegistry.mount(target, { assetId: selected.asset!.id, revisionId: base.revisionId, name: selected.name, kind: kind as never, bytes: base.bytes });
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
  }, [editing, editorHost, editorRegistry, selected?.asset, selected?.name]);

  const loadTree = useCallback(async () => {
    const walk = async (parentId?: string): Promise<TreeRow[]> => Promise.all((await management.list(parentId)).map(async row => row.kind === 'folder' ? { ...row, children: await walk(row.id) } : row));
    setBusy(true); setError('');
    try { setTree(await walk()); } catch (cause) { setError(cause instanceof Error ? cause.message : '读取资料失败。'); } finally { setBusy(false); }
  }, [management]);
  useEffect(() => { void loadTree(); }, [loadTree]);

  const flatten = (rows: readonly TreeRow[]): LibraryTreeEntry[] => rows.flatMap(row => [row, ...(row.children ? flatten(row.children) : [])]);
  const allEntries = flatten(tree);
  const findById = (id: string) => allEntries.find(row => row.id === id);
  const open = async (entry: LibraryTreeEntry) => {
    setMenu(undefined); setError(''); setNotice(''); setDraft(undefined); setOfficePreview(undefined); setHtmlPreview(''); clearOriginal(); closeEditor();
    if (entry.kind === 'folder') { setExpanded(old => { const next = new Set(old); next.has(entry.id) ? next.delete(entry.id) : next.add(entry.id); return next; }); return; }
    setSelected(entry); setView('library'); setContent('');
    if (entry.asset?.status === 'disabled') return;
    try {
      const revisionId = entry.revision?.id ?? hits.find(hit => hit.nodeId === entry.id)?.revisionId;
      if (entry.revision?.conversionStatus === 'ready') setContent(await management.readText(entry.asset!.id, revisionId));
      if (entry.asset?.kind === 'pdf') { const bytes = await management.readOriginal(entry.asset.id, revisionId); setOriginalUrl(URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))); }
      if (entry.asset?.kind === 'html') { const bytes = await management.readOriginal(entry.asset.id, revisionId); setHtmlPreview(new TextDecoder().decode(bytes)); }
      if ((entry.asset?.kind === 'docx' || entry.asset?.kind === 'pptx' || entry.asset?.kind === 'xlsx') && previewRegistry.canOpen(entry.asset.kind)) {
        const bytes = await management.readOriginal(entry.asset.id, revisionId);
        setOfficePreview({ name: entry.name, kind: entry.asset.kind, bytes });
        // 在线编辑需要同一份当前修订字节作为基线；修订号由 Host 权威返回，客户端不猜。
        if (entry.revision && EDITABLE_KINDS.has(entry.asset.kind) && bytes.length <= MAX_EDIT_BYTES) baseRef.current = { revisionId: entry.revision.id, bytes };
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : '读取资料失败。'); }
  };
  const runSearch = async (nextView: View = 'search', nextQuery = query) => {
    setView(nextView); setSelected(undefined); clearOriginal(); setBusy(true); setError('');
    try { setHits(await management.search(nextQuery, nextView === 'outputs' ? { sources: ['task'] } : nextView === 'search' ? { ...(searchKind ? { kinds: [searchKind] } : {}), ...(searchSource ? { sources: [searchSource] } : {}), ...(searchAfter ? { updatedAfter: new Date(`${searchAfter}T00:00:00`).toISOString() } : {}) } : {})); } catch (cause) { setError(cause instanceof Error ? cause.message : '搜索失败。'); } finally { setBusy(false); }
  };
  const createFolder = async (name: string, parentId?: string) => { try { await management.createFolder(name, parentId); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '新建文件夹失败。'); } };
  const createText = async (kind: 'markdown' | 'text', name: string, parentId?: string) => { const extension = kind === 'markdown' ? '.md' : '.txt'; const finalName = name.toLowerCase().endsWith(extension) ? name : `${name}${extension}`; try { await management.importFile(new File([kind === 'markdown' ? `# ${finalName.slice(0, -extension.length)}\n` : '\n'], finalName, { type: kind === 'markdown' ? 'text/markdown' : 'text/plain' }), parentId); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '新建资料失败。'); } };
  const files = async (list: FileList | null) => { if (!list?.length) return; setBusy(true); try { for (const file of list) await management.importFile(file, uploadParent.current); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '导入文件失败。'); } finally { setBusy(false); uploadParent.current = undefined; if (upload.current) upload.current.value = ''; } };
  const remove = async (entry: LibraryTreeEntry) => { try { await management.remove(entry.id); if (selected?.id === entry.id) setSelected(undefined); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '删除失败。'); } };
  const rename = async (entry: LibraryTreeEntry, name: string) => { try { await management.rename(entry.id, name); if (selected?.id === entry.id) setSelected({ ...selected, name }); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '重命名失败。'); } };
  const addToTask = async (entry: LibraryTreeEntry) => { setMenu(undefined); setError(''); try { await startConversation(entry); } catch (cause) { setError(cause instanceof Error ? cause.message : '新建对话失败。'); } };
  const setStatus = async (entry: LibraryTreeEntry) => { if (!entry.asset) return; const status = entry.asset.status === 'disabled' ? 'active' : 'disabled'; try { const next = await management.setAssetStatus(entry.asset.id, status); if (selected?.id === entry.id) setSelected(next); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '更新状态失败。'); } };
  const entryPath = (entry: LibraryTreeEntry): string => { const names = [entry.name]; let parentId = entry.parentId; const seen = new Set<string>(); while (parentId && !seen.has(parentId)) { seen.add(parentId); const parent = findById(parentId); if (!parent) break; names.unshift(parent.name); parentId = parent.parentId; } return `我的资料 / ${names.join(' / ')}`; };
  const beginMove = (entry: LibraryTreeEntry) => { setMoving(entry); setFolderTargets([{ label: '我的资料（根目录）' }, ...allEntries.filter(row => row.kind === 'folder').map(row => ({ id: row.id, label: entryPath(row) }))]); };
  const move = async (parentId?: string) => { if (!moving) return; try { await management.move(moving.id, parentId); setMoving(undefined); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '移动失败。'); } };
  const beginEdit = async () => { if (!selected?.asset) return; try { const next = await management.createDraft(selected.asset.id, selected.revision?.id); setDraft(next); setDraftContent(next.content); } catch (cause) { setError(cause instanceof Error ? cause.message : '创建草稿失败。'); } };
  const publishDraft = async () => { if (!draft) return; try { const saved = draftContent === draft.content ? draft : await management.updateDraft(draft.id, draftContent, draft.revision); const next = await management.publishDraft(saved.id, saved.revision); setSelected(next); setContent(draftContent); setDraft(undefined); await loadTree(); } catch (cause) { setError(cause instanceof Error ? cause.message : '发布失败。'); } };
  const downloadOriginal = async () => { if (!selected?.asset) return; try { const bytes = await management.readOriginal(selected.asset.id, selected.revision?.id); const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: selected.asset.mediaType })); const link = document.createElement('a'); link.href = url; link.download = selected.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); } catch (cause) { setError(cause instanceof Error ? cause.message : '读取原件失败。'); } };
  // 进入在线编辑：确保当前修订字节已就绪，编辑器挂载交给注入的编辑类插件。
  const beginOnlineEdit = async () => {
    if (!selected?.asset || opening) return;
    setError(''); setSaveError(''); setSaveNote(''); setOpening(true);
    try {
      if (!baseRef.current) {
        const revisionId = selected.revision?.id;
        if (!revisionId) throw new Error('该资料没有可编辑的当前修订。');
        const bytes = await management.readOriginal(selected.asset.id, revisionId);
        if (bytes.length > MAX_EDIT_BYTES) throw new Error('文件超过 25 MB，暂不支持在线编辑，请下载后修改再上传。');
        baseRef.current = { revisionId, bytes };
      }
      setEditing(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '打开在线编辑失败。'); }
    finally { setOpening(false); }
  };
  // 保存：编辑器交回新字节，资料库按授权与修订冲突检测追加一条新修订，成功后推进编辑器基线。
  const saveOnlineEdit = async () => {
    const handle = editorRef.current, base = baseRef.current;
    if (!handle || !base || !selected?.asset || writing) return;
    setWriting('save'); setSaveError(''); setSaveNote('');
    try {
      const bytes = await handle.save();
      if (!bytes) { setSaveNote('没有需要保存的修改。'); return; }
      const next = await management.appendRevision(selected.asset.id, bytes, base.revisionId, selected.asset.mediaType);
      handle.acknowledge?.();
      baseRef.current = { revisionId: next.revision?.id ?? base.revisionId, bytes };
      setSelected(next);
      setSaveNote(`已保存为第 ${next.revision?.number ?? ''} 版。`);
      if (next.revision?.conversionStatus === 'ready') setContent(await management.readText(selected.asset.id, next.revision.id));
      setOfficePreview(old => old ? { ...old, bytes } : old);
      await loadTree();
    } catch (cause) { setSaveError(cause instanceof Error ? cause.message : '保存失败。'); }
    finally { setWriting(null); }
  };
  // 退出编辑：未保存的改动由用户明确放弃；不静默写回。
  const exitOnlineEdit = () => { if (writing) return; closeEditor(); };
  const showMenu = (event: React.MouseEvent, state: Omit<MenuState, 'x' | 'y'>) => { event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); setMenu({ ...state, x: Math.min(rect.left, window.innerWidth - 210), y: rect.bottom + 5 }); };
  const submitDialog = async () => {
    if (!dialog) return;
    const current = dialog;
    const value = current.value.trim();
    if ((current.kind === 'create-markdown' || current.kind === 'create-text' || current.kind === 'create-folder' || current.kind === 'rename') && !value) return;
    setDialog(undefined);
    switch (current.kind) {
      case 'create-markdown': await createText('markdown', value, current.parentId); break;
      case 'create-text': await createText('text', value, current.parentId); break;
      case 'create-folder': await createFolder(value, current.parentId); break;
      case 'rename': await rename(current.entry, value); break;
      case 'remove': await remove(current.entry); break;
      case 'status': await setStatus(current.entry); break;
    }
  };

  const Tree = ({ rows, depth = 0 }: { rows: readonly TreeRow[]; depth?: number }) => <>{rows.map(row => <React.Fragment key={row.id}><div className={`wd-library-tree-row${selected?.id === row.id ? ' selected' : ''}${row.asset?.status === 'disabled' ? ' disabled' : ''}`} style={{ paddingLeft: 12 + depth * 16 }} onClick={() => void open(row)}><button className="wd-library-disclosure" tabIndex={-1}>{row.kind === 'folder' ? (expanded.has(row.id) ? '⌄' : '›') : ''}</button><span className={`wd-library-kind kind-${row.asset?.kind ?? 'folder'}`}>{icon(row)}</span><span className="wd-library-name">{row.name}</span><button className="wd-library-more" aria-label={`${row.name} 更多操作`} onClick={event => showMenu(event, { entry: row })}>•••</button></div>{row.kind === 'folder' && expanded.has(row.id) ? <Tree rows={row.children ?? []} depth={depth + 1} /> : null}</React.Fragment>)}</>;
  const resultEntries = hits.map(hit => findById(hit.nodeId)).filter((row): row is LibraryTreeEntry => Boolean(row));

  return <section className="wd-library"><style>{libraryCss}</style>
    {/* 窄视口下二级栏折叠（UI-DESIGN 第 9 节），开关用于收起官方全局导航让出宽度（与技能、专家、连接器一致）。
        开关必须留在折叠容器之外，否则会随二级栏一起消失。 */}
    <button className="wd-library-nav-toggle" onClick={toggleNavigation} aria-label="切换导航">☰</button>
    <aside className="wd-library-sidebar"><header><h1>资料库</h1></header><nav className="wd-library-nav"><button className={view === 'search' ? 'active' : ''} onClick={() => { setView('search'); setSelected(undefined); }}>⌕ <span>搜索</span></button><button className={view === 'recent' ? 'active' : ''} onClick={() => void runSearch('recent', '')}>◷ <span>最近</span></button><button className={view === 'outputs' ? 'active' : ''} onClick={() => void runSearch('outputs', '')}>▱ <span>本地产物</span></button></nav><div className="wd-library-section-title"><span>我的资料</span><button aria-label="新建或导入" onClick={event => showMenu(event, { create: true })}>＋</button></div><div className="wd-library-tree" onClick={() => setView('library')}><Tree rows={tree} /></div><footer>本地资料库 · 仅当前设备</footer><input ref={upload} className="wd-library-upload" type="file" multiple accept=".md,.markdown,.txt,.html,.htm,.pdf,.docx,.pptx,.xlsx" onChange={event => void files(event.currentTarget.files)} /></aside>
    <main className="wd-library-content">{notice ? <div className="wd-library-toast success">{notice}</div> : null}{error ? <div className="wd-library-toast error">{error}</div> : null}
      {selected ? <><header className="wd-library-document-header"><div><span>{entryPath(selected).replace(` / ${selected.name}`, '')}</span><b>/</b><strong>{selected.name}</strong>{selected.asset?.status === 'disabled' ? <em>已停用</em> : selected.revision?.conversionStatus === 'failed' ? <em>转换失败</em> : selected.revision?.conversionStatus === 'pending' ? <em>转换中</em> : null}</div><div className="wd-library-head-actions">{isEditable(selected) ? <button onClick={() => void beginEdit()}>编辑</button> : null}{canEdit ? <button onClick={() => void beginOnlineEdit()} disabled={opening}>{opening ? '正在打开…' : '在线编辑'}</button> : null}{editing ? <><button className="primary" onClick={() => void saveOnlineEdit()} disabled={writing !== null}>{writing === 'save' ? '保存中…' : '保存到资料库'}</button><button onClick={exitOnlineEdit} disabled={writing !== null}>退出编辑</button></> : null}<button onClick={() => void downloadOriginal()}>下载</button><button onClick={event => showMenu(event, { entry: selected })}>•••</button></div></header><div className="wd-library-document-body" data-kind={selected.asset?.kind}>{selected.revision?.conversionStatus === 'failed' ? <div className="wd-library-conversion-warning">原件已安全保存，但检索文本转换失败，因此暂不可搜索。仍可预览或下载原件。</div> : null}{editing ? <div key="online-editor" className="wd-library-online-editor"><div className="wd-library-online-editor-status" role="status">{saveError ? <span className="error">{saveError}</span> : saveNote || `正在在线编辑「${selected.name}」；保存到资料库会生成新的只读修订。`}</div><div ref={setEditorHost} className="wd-library-online-editor-host" /></div> : draft ? <div key="draft-editor" className="wd-library-editor"><div className="wd-library-editor-bar"><strong>编辑草稿</strong><span>发布后生成新的只读修订</span><button onClick={() => setDraft(undefined)}>取消</button><button className="primary" onClick={() => void publishDraft()}>发布新版本</button></div><div className="wd-library-diff"><section><b>当前修订</b><pre>{draft.content}</pre></section><section><b>草稿预览</b><pre>{draftContent}</pre></section></div><textarea aria-label="草稿内容" value={draftContent} onChange={event => setDraftContent(event.currentTarget.value)} /></div> : selected.asset?.status === 'disabled' ? <div key="disabled" className="wd-library-state">这份资料已停用。重新启用后才能查看或用于任务。</div> : originalUrl ? <iframe key="pdf" className="wd-library-pdf" title={selected.name} src={originalUrl} /> : htmlPreview ? <iframe key="html" className="wd-library-html" title={selected.name} sandbox="allow-scripts" srcDoc={isolatedHtml(htmlPreview)} /> : officePreview ? <div key="office-preview" ref={officeHost} className="wd-library-office-preview" /> : <article key="original" className={`wd-library-original ${selected.asset?.kind ?? ''}`}><div className="wd-library-meta">修订 {selected.revision?.number ?? 1} · {selected.asset?.kind === 'docx' || selected.asset?.kind === 'pptx' ? 'Office 原始预览不可用，显示检索文本' : '原始内容'}</div>{selected.asset?.kind === 'markdown' ? <MarkdownDocument content={content} /> : <pre>{content}</pre>}</article>}</div></>
      : view === 'search' ? <div className="wd-library-list-view"><h2>搜索</h2><form onSubmit={event => { event.preventDefault(); void runSearch('search'); }}><input autoFocus value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="搜索资料名称和内容"/><button>搜索</button></form><div className="wd-library-filters"><select aria-label="资料类型" value={searchKind} onChange={event => setSearchKind(event.currentTarget.value as LibraryAssetKind | '')}><option value="">全部类型</option><option value="markdown">Markdown</option><option value="text">TXT</option><option value="html">HTML</option><option value="pdf">PDF</option><option value="docx">Word</option><option value="pptx">PowerPoint</option><option value="xlsx">Excel</option></select><select aria-label="资料来源" value={searchSource} onChange={event => setSearchSource(event.currentTarget.value as LibraryAsset['source'] | '')}><option value="">全部来源</option><option value="upload">上传导入</option><option value="created">新建资料</option><option value="task">本地产物</option></select><label>更新日期从 <input type="date" value={searchAfter} onChange={event => setSearchAfter(event.currentTarget.value)} /></label></div>{busy ? <div className="wd-library-state">正在搜索…</div> : <ResultList rows={resultEntries} hits={hits} open={open} />}</div>
      : view === 'recent' || view === 'outputs' ? <div className="wd-library-list-view"><h2>{view === 'recent' ? '最近' : '本地产物'}</h2>{busy ? <div className="wd-library-state">正在读取…</div> : <ResultList rows={resultEntries} hits={hits} open={open} />}</div>
      : <div className="wd-library-welcome"><div className="wd-library-welcome-icon">▤</div><h2>我的资料</h2><p>从左侧选择资料，在这里查看原始内容。</p><button onClick={event => showMenu(event, { create: true })}>新建或导入资料</button></div>}
    </main>
    {menu ? <div className="wd-library-popover" style={{ left: menu.x, top: menu.y }} onClick={event => event.stopPropagation()}>{menu.create ? <><button onClick={() => { setDialog({ kind: 'create-markdown', parentId: menu.parentId, value: '未命名文档.md' }); setMenu(undefined); }}>新建文档（.md）</button><button onClick={() => { setDialog({ kind: 'create-text', parentId: menu.parentId, value: '未命名文本.txt' }); setMenu(undefined); }}>新建文本（.txt）</button><button onClick={() => { setDialog({ kind: 'create-folder', parentId: menu.parentId, value: '新建文件夹' }); setMenu(undefined); }}>新建文件夹</button><hr/><button onClick={() => { uploadParent.current = menu.parentId; upload.current?.click(); setMenu(undefined); }}>上传和导入</button></> : menu.entry ? <>{menu.entry.kind === 'folder' ? <><button onClick={event => showMenu(event, { create: true, parentId: menu.entry!.id })}>在此新建或导入</button><hr/></> : null}<button onClick={() => void addToTask(menu.entry!)}>添加到新对话</button><hr/><button onClick={() => { beginMove(menu.entry!); setMenu(undefined); }}>移动到…</button><button onClick={() => { setDialog({ kind: 'rename', entry: menu.entry!, value: menu.entry!.name }); setMenu(undefined); }}>重命名</button>{menu.entry.asset ? <button onClick={() => { menu.entry!.asset?.status === 'disabled' ? void setStatus(menu.entry!) : setDialog({ kind: 'status', entry: menu.entry!, value: '' }); setMenu(undefined); }}>{menu.entry.asset.status === 'disabled' ? '重新启用' : '停用'}</button> : null}<button className="danger" onClick={() => { setDialog({ kind: 'remove', entry: menu.entry!, value: '' }); setMenu(undefined); }}>删除</button></> : null}</div> : null}
    <ActionModal dialog={dialog} setDialog={setDialog} submit={() => void submitDialog()} />
    <Modal open={Boolean(moving)} label={moving ? `移动“${moving.name}”` : '移动资料'} className="library-move-dialog" onClose={() => setMoving(undefined)}><h2>移动“{moving?.name}”</h2><p>选择新的保存位置</p><div className="library-move-targets">{moving ? folderTargets.filter(target => target.id !== moving.id).map(target => <button key={target.id ?? 'root'} onClick={() => void move(target.id)}>📁 <span>{target.label}</span><i>›</i></button>) : null}</div><div className="library-dialog-actions"><button onClick={() => setMoving(undefined)}>取消</button></div></Modal>
  </section>;
}

const isEditable = (entry?: LibraryTreeEntry) => entry?.asset?.status !== 'disabled' && (entry?.asset?.kind === 'markdown' || entry?.asset?.kind === 'text');
function ResultList({ rows, hits, open }: { rows: readonly LibraryTreeEntry[]; hits: readonly LibrarySearchHit[]; open: (row: LibraryTreeEntry) => Promise<void> }) {
  const typeName = { markdown: 'Markdown', text: 'TXT', html: 'HTML', pdf: 'PDF', docx: 'Word', pptx: 'PowerPoint', xlsx: 'Excel' } as const;
  return rows.length ? <div className="wd-library-results">{rows.map(row => { const hit = hits.find(value => value.nodeId === row.id); return <button key={row.id} onClick={() => void open(row)}><span className={`wd-library-kind kind-${row.asset?.kind ?? 'folder'}`}>{icon(row)}</span><span><strong>{row.name}</strong><small>{row.asset ? typeName[row.asset.kind] : '文件夹'} · {hit?.folderPath ?? '我的资料'} · 修订 {row.revision?.number ?? 1} · {row.revision?.conversionStatus === 'ready' ? '可搜索' : row.revision?.conversionStatus === 'failed' ? '转换失败' : '转换中'}</small><small>{row.asset?.source === 'task' ? '本地产物' : row.asset?.source === 'created' ? '新建资料' : '上传导入'} · {new Date(row.updatedAt).toLocaleString()}{hit?.location ? ` · ${hit.location}` : ''}</small>{hit?.excerpt ? <span className="wd-library-excerpt">{hit.excerpt}</span> : null}</span><i>›</i></button>; })}</div> : <div className="wd-library-state">没有找到资料。</div>;
}

function ActionModal({ dialog, setDialog, submit }: { dialog?: ActionDialog; setDialog: (value?: ActionDialog) => void; submit: () => void }) {
  const input = dialog && ['create-markdown', 'create-text', 'create-folder', 'rename'].includes(dialog.kind);
  const title = !dialog ? '' : dialog.kind === 'create-markdown' ? '新建 Markdown 文档' : dialog.kind === 'create-text' ? '新建 TXT 文本' : dialog.kind === 'create-folder' ? '新建文件夹' : dialog.kind === 'rename' ? '重命名' : dialog.kind === 'remove' ? '删除资料' : '停用资料';
  const entry = dialog && 'entry' in dialog ? dialog.entry : undefined;
  return <Modal open={Boolean(dialog)} label={title || '资料操作'} className="library-action-dialog" onClose={() => setDialog(undefined)}><form onSubmit={event => { event.preventDefault(); submit(); }}><h2>{title}</h2>{input && dialog ? <label>名称<input autoFocus value={dialog.value} onChange={event => setDialog({ ...dialog, value: event.currentTarget.value })} /></label> : <p>{dialog?.kind === 'remove' ? `删除“${entry?.name}”及其本地修订？此操作无法撤销。` : `停用“${entry?.name}”后，它将不再参与搜索和任务引用。`}</p>}<div className="library-dialog-actions"><button type="button" onClick={() => setDialog(undefined)}>取消</button><button className={dialog?.kind === 'remove' ? 'danger' : 'primary'} type="submit">{dialog?.kind === 'remove' ? '删除' : dialog?.kind === 'status' ? '停用' : '确定'}</button></div></form></Modal>;
}

function MarkdownDocument({ content }: { content: string }) {
  const rows = content.replace(/\r\n?/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let code: string[] | undefined;
  let list: string[] = [];
  const flushList = () => { if (list.length) { blocks.push(<ul key={`list-${blocks.length}`}>{list.map((item, index) => <li key={index}>{inlineMarkdown(item)}</li>)}</ul>); list = []; } };
  rows.forEach((row, index) => {
    if (/^```/.test(row)) { if (code) { blocks.push(<pre className="md-code" key={`code-${index}`}><code>{code.join('\n')}</code></pre>); code = undefined; } else { flushList(); code = []; } return; }
    if (code) { code.push(row); return; }
    const heading = /^(#{1,6})\s+(.+)$/.exec(row);
    if (heading) { flushList(); const level = heading[1].length; blocks.push(React.createElement(`h${level}`, { key: `h-${index}` }, inlineMarkdown(heading[2]))); return; }
    const bullet = /^[-*+]\s+(.+)$/.exec(row);
    if (bullet) { list.push(bullet[1]); return; }
    flushList();
    if (/^---+$/.test(row.trim())) blocks.push(<hr key={`hr-${index}`} />);
    else if (row.trim()) blocks.push(<p key={`p-${index}`}>{inlineMarkdown(row)}</p>);
  });
  flushList();
  if (code) blocks.push(<pre className="md-code" key="code-last"><code>{code.join('\n')}</code></pre>);
  return <div className="wd-library-markdown">{blocks}</div>;
}

function inlineMarkdown(value: string) {
  const parts = value.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => part.startsWith('`') ? <code key={index}>{part.slice(1, -1)}</code> : part.startsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part);
}

function isolatedHtml(source: string) {
  const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; media-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'none'; frame-src 'none';">`;
  return /<head(?:\s[^>]*)?>/i.test(source) ? source.replace(/<head(?:\s[^>]*)?>/i, match => `${match}${policy}`) : `${policy}${source}`;
}
