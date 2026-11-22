import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Context } from '@deepseek-ai/cordis';
import Storage from '@deepseek-ai/dsh-storage';
import * as JsonStorage from '@deepseek-ai/dsh-storage-json';
import * as StorageDomain from '@deepseek-ai/dsh-storage-domain';
import { renderSkillContent } from '@deepseek-ai/dsh-skill';
import JSZip from 'jszip';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { buildLibrarySelectionContext, LibraryManager } from '../dist/index.js';

const actor = {
  principalId: 'owner-a', organizationId: 'organization-a', requestId: 'request-a', resolvedBy: 'test',
};

async function boot(storageRoot, libraryRoot, options = {}) {
  const ctx = new Context();
  try {
    await ctx.plugin(Storage);
    await ctx.plugin(JsonStorage, { root: storageRoot });
    await ctx.plugin(StorageDomain, { backend: 'json' });
    await ctx.plugin(LibraryManager, { root: libraryRoot, ...options });
    return ctx;
  } catch (error) { await ctx.fiber.dispose(); throw error; }
}

async function docxBytes(text) {
  const zip = new JSZip();
  zip.file('word/document.xml', `<w:document xmlns:w="urn:w"><w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:body></w:document>`);
  return new Uint8Array(await zip.generateAsync({ type: 'uint8array' }));
}

async function pptxBytes(title, body) {
  const zip = new JSZip();
  zip.file('ppt/slides/slide1.xml', `<p:sld xmlns:p="urn:p" xmlns:a="urn:a"><a:t>${title}</a:t><a:t>${body}</a:t></p:sld>`);
  return new Uint8Array(await zip.generateAsync({ type: 'uint8array' }));
}

async function pdfBytes(text) {
  const document = await PDFDocument.create(); const page = document.addPage([400, 300]);
  const font = await document.embedFont(StandardFonts.Helvetica); page.drawText(text, { x: 40, y: 240, size: 18, font });
  return new Uint8Array(await document.save());
}

async function xlsxBytes(label) {
  const zip = new JSZip();
  zip.file('xl/sharedStrings.xml', `<sst xmlns="urn:s"><si><r><t>名称</t></r><rPh sb="0" eb="1"><t>拼音注音</t></rPh><r><t>（剔除）</t></r></si><si><t>${label}</t></si></sst>`);
  zip.file('xl/worksheets/sheet1.xml', '<worksheet xmlns="urn:s"><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>数量</t></is></c></row><row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>42</v></c></row></sheetData></worksheet>');
  return new Uint8Array(await zip.generateAsync({ type: 'uint8array' }));
}

test('independent library plugin persists a tree, originals and searchable derived text across restart', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-test-'));
  const storageRoot = join(root, 'storage'); const libraryRoot = join(root, 'library'); let ctx;
  try {
    ctx = await boot(storageRoot, libraryRoot);
    assert.equal((await ctx.workdshLibrary.space(actor)).title, '我的资料');
    const folder = await ctx.workdshLibrary.createFolder(actor, '项目甲');
    const samples = [
      ['规则.md', new TextEncoder().encode('# 规则\n\n唯一词 MarkdownAlpha')],
      ['记录.txt', new TextEncoder().encode('唯一词 TextBravo')],
      ['看板.html', new TextEncoder().encode('<!doctype html><html><head><style>.card{color:teal}</style></head><body><main><h1>运营看板</h1><p class="card">唯一词 HtmlGolf</p><script>window.__not_searchable="ScriptHotel"</script></main></body></html>')],
      ['报告.docx', await docxBytes('唯一词 DocxCharlie')],
      ['简报.pptx', await pptxBytes('季度简报', '唯一词 PptxDelta')],
      ['附件.pdf', await pdfBytes('UniquePdfEcho')],
    ];
    const imported = [];
    for (const [name, bytes] of samples) imported.push(await ctx.workdshLibrary.importAsset(actor, { parentId: folder.id, name, bytes, operationId: `operation-${name}` }));
    for (const entry of imported) {
      const conversion = JSON.parse(await readFile(join(libraryRoot, dirname(entry.revision.contentRelativePath), 'conversion.json'), 'utf8'));
      assert.equal(conversion.originalSha256, entry.revision.originalSha256);
      assert.ok(Array.isArray(conversion.locations));
    }
    assert.match(JSON.parse(await readFile(join(libraryRoot, dirname(imported[2].revision.contentRelativePath), 'conversion.json'), 'utf8')).locations[0].label, /运营看板/);
    assert.deepEqual(JSON.parse(await readFile(join(libraryRoot, dirname(imported[3].revision.contentRelativePath), 'conversion.json'), 'utf8')).locations[0], { kind: 'paragraph', index: 1, label: '段落 1' });
    assert.match(JSON.parse(await readFile(join(libraryRoot, dirname(imported[4].revision.contentRelativePath), 'conversion.json'), 'utf8')).locations[0].label, /第 1 页/);
    const repeated = await ctx.workdshLibrary.importAsset(actor, { parentId: folder.id, name: '规则.md', bytes: samples[0][1], operationId: 'operation-规则.md' });
    assert.equal(repeated.asset.id, imported[0].asset.id);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { parentId: folder.id, name: '规则.md', bytes: new TextEncoder().encode('different'), operationId: 'operation-规则.md' }), /library\/operation-conflict/);
    assert.equal((await ctx.workdshLibrary.list(actor, folder.id)).length, 6);
    assert.equal((await ctx.workdshLibrary.search(actor, '')).length, 6, 'empty query powers recent assets');
    assert.deepEqual((await ctx.workdshLibrary.search(actor, '', { kinds: ['pptx'] })).map(hit => hit.name), ['简报.pptx']);
    assert.equal((await ctx.workdshLibrary.search(actor, '', { sources: ['task'] })).length, 0);
    assert.equal((await ctx.workdshLibrary.search(actor, 'DocxCharlie'))[0].name, '报告.docx');
    assert.equal((await ctx.workdshLibrary.search(actor, 'DocxCharlie'))[0].folderPath, '我的资料 / 项目甲');
    const htmlHit = (await ctx.workdshLibrary.search(actor, 'HtmlGolf'))[0];
    assert.equal(htmlHit.name, '看板.html');
    assert.equal((await ctx.workdshLibrary.search(actor, 'ScriptHotel')).length, 0, 'scripts do not enter search text');
    const pptxHit = (await ctx.workdshLibrary.search(actor, 'PptxDelta'))[0];
    assert.equal(pptxHit.name, '简报.pptx');
    assert.match(pptxHit.location, /第 1 页/);
    const pdfHit = (await ctx.workdshLibrary.search(actor, 'UniquePdfEcho'))[0];
    assert.equal(pdfHit.name, '附件.pdf');
    assert.match(pdfHit.location, /第 1 页/);
    assert.deepEqual(await ctx.workdshLibrary.readOriginal(actor, imported[1].asset.id), samples[1][1]);
    const selected = await ctx.workdshLibrary.setTaskSelection(actor, 'session-a', [folder.id]);
    assert.equal(selected.length, 6);
    assert.equal(selected.find(row => row.assetId === imported[1].asset.id).name, imported[1].name);
    assert.equal(selected.find(row => row.assetId === imported[1].asset.id).kind, 'text');
    const modelContext = await buildLibrarySelectionContext(ctx.workdshLibrary, actor, 'session-a');
    assert.match(modelContext, /用户明确添加到当前对话/);
    assert.match(modelContext, /不是工作区路径或文件系统路径/);
    assert.match(modelContext, /不要使用 Bash、Glob、文件读取工具/);
    assert.match(modelContext, /MarkdownAlpha/);
    assert.match(modelContext, /DocxCharlie/);
    assert.match(modelContext, /<library-document name="简报.pptx"/);
    const runtimeSessionId = '6e2918bb-d14f-4eb4-a68a-dc5a96bad20e';
    await ctx.workdshLibrary.setTaskSelection(actor, `session-${runtimeSessionId}`, [imported[4].id]);
    assert.equal((await ctx.workdshLibrary.taskSelection(actor, runtimeSessionId))[0].assetId, imported[4].asset.id, 'agent UUID resolves the UI session selection');
    const legacyRuntimeSessionId = '272cb8fe-29be-42e3-a75d-c06a5015649e';
    await ctx.workdshLibrary.setTaskSelection(actor, legacyRuntimeSessionId, [imported[3].id]);
    assert.equal((await ctx.workdshLibrary.taskSelection(actor, `session-${legacyRuntimeSessionId}`))[0].assetId, imported[3].asset.id, 'UI session ID resolves an agent UUID selection');
    const pinnedRevision = selected.find(row => row.assetId === imported[0].asset.id).revisionId;
    const draft = await ctx.workdshLibrary.createDraft(actor, imported[0].asset.id);
    const concurrentDraft = await ctx.workdshLibrary.createDraft(actor, imported[0].asset.id);
    const changed = await ctx.workdshLibrary.updateDraft(actor, draft.id, '# 新规则\n\n唯一词 RevisedFoxtrot', draft.revision);
    await assert.rejects(ctx.workdshLibrary.updateDraft(actor, draft.id, 'stale', draft.revision), /library\/revision-conflict/);
    const published = await ctx.workdshLibrary.publishDraft(actor, draft.id, changed.revision);
    assert.equal(published.revision.number, 2);
    await assert.rejects(ctx.workdshLibrary.publishDraft(actor, concurrentDraft.id, concurrentDraft.revision), /library\/base-revision-conflict/);
    assert.equal((await ctx.workdshLibrary.search(actor, 'RevisedFoxtrot')).length, 1);
    assert.equal((await ctx.workdshLibrary.taskSelection(actor, 'session-a')).find(row => row.assetId === imported[0].asset.id).revisionId, pinnedRevision);
    const disabled = await ctx.workdshLibrary.setAssetStatus(actor, imported[0].asset.id, 'disabled');
    assert.equal(disabled.asset.status, 'disabled');
    await assert.rejects(ctx.workdshLibrary.readText(actor, imported[0].asset.id), /library\/disabled/);
    await assert.rejects(ctx.workdshLibrary.setTaskSelection(actor, 'session-b', [imported[0].id]), /library\/disabled/);
    assert.equal((await ctx.workdshLibrary.setTaskSelection(actor, 'session-folder', [folder.id])).length, 5, 'folder selection omits disabled descendants');
    assert.equal((await ctx.workdshLibrary.search(actor, 'RevisedFoxtrot')).length, 0);
    await ctx.workdshLibrary.setAssetStatus(actor, imported[0].asset.id, 'active');
    assert.equal((await ctx.workdshLibrary.search(actor, 'RevisedFoxtrot')).length, 1);
    await ctx.workdshLibrary.rename(actor, folder.id, '项目甲（归档）');
    await ctx.fiber.dispose(); ctx = undefined;

    ctx = await boot(storageRoot, libraryRoot);
    const roots = await ctx.workdshLibrary.list(actor);
    assert.equal(roots[0].name, '项目甲（归档）');
    assert.equal((await ctx.workdshLibrary.search(actor, 'RevisedFoxtrot')).length, 1);
    await ctx.workdshLibrary.remove(actor, roots[0].id);
    assert.equal((await ctx.workdshLibrary.list(actor)).length, 0);
    assert.equal((await ctx.workdshLibrary.search(actor, 'MarkdownAlpha')).length, 0);
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});

test('library imports xlsx originals, derives searchable sheets and appends immutable revisions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-xlsx-')); let ctx;
  try {
    ctx = await boot(join(root, 'storage'), join(root, 'library'));
    const sheet = await ctx.workdshLibrary.importAsset(actor, { name: '报价表.xlsx', bytes: await xlsxBytes('唯一词 SheetHotel'), operationId: 'xlsx-import' });
    assert.equal(sheet.asset.kind, 'xlsx');
    assert.equal(sheet.asset.mediaType, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    assert.equal(sheet.revision.conversionStatus, 'ready');
    const derived = await ctx.workdshLibrary.readText(actor, sheet.asset.id);
    assert.match(derived, /名称/);
    assert.match(derived, /数量/);
    assert.match(derived, /42/);
    assert.doesNotMatch(derived, /拼音注音/, 'phonetic annotations are stripped from shared strings');
    const hit = (await ctx.workdshLibrary.search(actor, 'SheetHotel'))[0];
    assert.equal(hit.name, '报价表.xlsx');
    assert.match(hit.location, /工作表 1/);
    assert.match(hit.excerpt, /SheetHotel|数量/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '伪装.xlsx', bytes: new TextEncoder().encode('not a zip'), operationId: 'fake-xlsx' }), /library\/invalid-office-file/);
    const noSheet = new JSZip(); noSheet.file('xl/sharedStrings.xml', '<sst xmlns="urn:s"/>');
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '空表.xlsx', bytes: new Uint8Array(await noSheet.generateAsync({ type: 'uint8array' })), operationId: 'xlsx-no-sheet' }), /library\/invalid-xlsx/);

    const edited = await xlsxBytes('唯一词 SheetIndia');
    const appended = await ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: edited, baseRevisionId: sheet.revision.id, operationId: 'xlsx-edit-1' });
    assert.equal(appended.revision.number, 2);
    assert.notEqual(appended.revision.id, sheet.revision.id);
    assert.equal(appended.asset.currentRevisionId, appended.revision.id);
    assert.deepEqual(await ctx.workdshLibrary.readOriginal(actor, sheet.asset.id, appended.revision.id), edited);
    assert.equal((await ctx.workdshLibrary.search(actor, 'SheetHotel')).length, 0, 'the superseded text leaves the index');
    assert.equal((await ctx.workdshLibrary.search(actor, 'SheetIndia')).length, 1);
    assert.equal((await ctx.workdshLibrary.readText(actor, sheet.asset.id, sheet.revision.id)).includes('SheetHotel'), true, 'the superseded revision stays immutable and readable');
    const replayed = await ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: edited, baseRevisionId: sheet.revision.id, operationId: 'xlsx-edit-1' });
    assert.equal(replayed.revision.id, appended.revision.id, 'the same operationId and bytes replay the original receipt');
    await assert.rejects(ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: await xlsxBytes('唯一词 SheetJuliet'), baseRevisionId: sheet.revision.id, operationId: 'xlsx-edit-1' }), /library\/operation-conflict/);
    await assert.rejects(ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: await xlsxBytes('唯一词 SheetKilo'), baseRevisionId: sheet.revision.id, operationId: 'xlsx-edit-2' }), /library\/revision-conflict/, 'a stale base revision is rejected instead of silently overwriting');
    await assert.rejects(ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: new Uint8Array(0), baseRevisionId: appended.revision.id, operationId: 'xlsx-edit-empty' }), /library\/file-size/);
    await assert.rejects(ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: edited, baseRevisionId: appended.revision.id, operationId: '   ' }), /library\/invalid-operation/);
    await ctx.workdshLibrary.setAssetStatus(actor, sheet.asset.id, 'disabled');
    await assert.rejects(ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: edited, baseRevisionId: appended.revision.id, operationId: 'xlsx-edit-3' }), /library\/disabled/);
    await ctx.workdshLibrary.setAssetStatus(actor, sheet.asset.id, 'active');
    const broken = await ctx.workdshLibrary.appendRevision(actor, { assetId: sheet.asset.id, bytes: await xlsxBytes('唯一词 SheetLima'), baseRevisionId: appended.revision.id, operationId: 'xlsx-edit-4', mediaType: 'application/octet-stream' });
    assert.equal(broken.asset.mediaType, 'application/octet-stream');
    assert.equal(broken.revision.number, 3);
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});

test('library rejects name conflicts, unsupported files, cycles and cross-owner reads', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-boundary-')); let ctx;
  try {
    ctx = await boot(join(root, 'storage'), join(root, 'library'));
    const folder = await ctx.workdshLibrary.createFolder(actor, '合同');
    await assert.rejects(ctx.workdshLibrary.createFolder(actor, '合同'), /library\/name-conflict/);
    await assert.rejects(ctx.workdshLibrary.move(actor, folder.id, folder.id), /library\/cycle/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '程序.exe', bytes: new Uint8Array([1]), operationId: 'bad-format' }), /library\/unsupported-format/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '伪装.pdf', bytes: new TextEncoder().encode('not a pdf'), operationId: 'fake-pdf' }), /library\/invalid-pdf/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '伪装.docx', bytes: new TextEncoder().encode('not a zip'), operationId: 'fake-docx' }), /library\/invalid-office-file/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '坏编码.txt', bytes: new Uint8Array([0xff, 0xfe, 0xfd]), operationId: 'bad-utf8' }), /library\/invalid-text/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '伪装.html', bytes: new TextEncoder().encode('plain text only'), operationId: 'fake-html' }), /library\/invalid-html/);
    const bomb = new JSZip(); bomb.file('word/document.xml', 'A'.repeat(2 * 1024 * 1024));
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '压缩炸弹.docx', bytes: new Uint8Array(await bomb.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 9 } })), operationId: 'zip-bomb' }), /library\/archive-limit/);
    const cancelled = new AbortController(); cancelled.abort();
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '取消.md', bytes: new TextEncoder().encode('cancelled'), operationId: 'cancelled' }, cancelled.signal), /AbortError/);
    assert.equal((await ctx.workdshLibrary.list(actor)).length, 1, 'failed and cancelled imports create no asset');
    const item = await ctx.workdshLibrary.importAsset(actor, { name: '私有.txt', bytes: new TextEncoder().encode('private'), operationId: 'private' });
    const other = { ...actor, principalId: 'owner-b', requestId: 'request-b' };
    await assert.rejects(ctx.workdshLibrary.readText(other, item.asset.id), /library\/not-found/);
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});

test('library enforces an aggregate immutable-revision quota', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-quota-')); let ctx;
  try {
    ctx = await boot(join(root, 'storage'), join(root, 'library'), { maxTotalBytes: 10, maxSelectionBytes: 5 });
    const first = await ctx.workdshLibrary.importAsset(actor, { name: '一.txt', bytes: new TextEncoder().encode('123456'), operationId: 'quota-1' });
    await assert.rejects(ctx.workdshLibrary.setTaskSelection(actor, 'oversized-selection', [first.id]), /library\/selection-too-large/);
    await assert.rejects(ctx.workdshLibrary.importAsset(actor, { name: '二.txt', bytes: new TextEncoder().encode('abcdef'), operationId: 'quota-2' }), /library\/quota-exceeded/);
    assert.deepEqual((await ctx.workdshLibrary.list(actor)).map(row => row.name), ['一.txt']);
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});

test('library retains an original when an otherwise valid conversion crashes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-failed-conversion-')); let ctx;
  try {
    ctx = await boot(join(root, 'storage'), join(root, 'library'), { converter: async () => { throw new Error('converter crashed'); } });
    const bytes = new TextEncoder().encode('source remains intact');
    const entry = await ctx.workdshLibrary.importAsset(actor, { name: '保留原件.txt', bytes, operationId: 'failed-conversion' });
    assert.equal(entry.revision.conversionStatus, 'failed');
    assert.match(entry.revision.conversionWarnings[0], /converter crashed/);
    assert.deepEqual(await ctx.workdshLibrary.readOriginal(actor, entry.asset.id), bytes);
    await assert.rejects(ctx.workdshLibrary.readText(actor, entry.asset.id), /library\/conversion-failed/);
    assert.equal((await ctx.workdshLibrary.search(actor, 'source')).length, 0);
    assert.equal((await ctx.workdshLibrary.search(actor, '')).at(0).revisionId, entry.revision.id, 'failed conversions remain visible in Recent');
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});

test('selected library revisions and an explicitly invoked skill coexist in one model step', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-skill-integration-')); let ctx;
  try {
    ctx = await boot(join(root, 'storage'), join(root, 'library'));
    const imported = await ctx.workdshLibrary.importAsset(actor, {
      name: '客户访谈.md',
      bytes: new TextEncoder().encode('# 客户访谈\n\n客户希望下周交付。负责人是王工。风险是原料延期。'),
      operationId: 'library-skill-integration',
    });
    const sessionId = 'library-skill-session';
    const selected = await ctx.workdshLibrary.setTaskSelection(actor, sessionId, [imported.id]);
    const libraryContext = await buildLibrarySelectionContext(ctx.workdshLibrary, actor, sessionId);
    const skillContext = renderSkillContent({
      name: 'material-organizer',
      provider: 'integration-test',
      content: '按主题、结论、负责人、时间和风险整理资料；不得遗漏原文中的明确事实。',
    });
    const userMessage = '/material-organizer 整理已添加资料，输出结构化摘要。';

    assert.equal(selected[0].revisionId, imported.revision.id, 'the conversation pins the selected revision');
    assert.match(libraryContext, /<library-document name="客户访谈.md"/);
    assert.match(libraryContext, /客户希望下周交付/);
    assert.match(skillContext, /<skill_content name="material-organizer">/);
    assert.match(skillContext, /按主题、结论、负责人、时间和风险整理资料/);
    assert.equal(userMessage, '/material-organizer 整理已添加资料，输出结构化摘要。');
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});

test('library import endpoint forwards a whitelisted source and sourceTaskId', async () => {
  const root = await mkdtemp(join(tmpdir(), 'workdsh-library-import-source-')); let ctx;
  try {
    ctx = await boot(join(root, 'storage'), join(root, 'library'));
    let handler;
    Object.defineProperty(ctx, 'connection', { value: { fetch: { register: spec => { handler = spec.fetch; return () => {}; } } }, configurable: true });
    Object.defineProperty(ctx, 'workdshIdentity', { value: { profile: () => ({ principalId: actor.principalId, organization: { id: actor.organizationId }, resolvedBy: actor.resolvedBy }) }, configurable: true });
    const { registerLibraryConnection } = await import('../dist/remote/connection-api.js');
    registerLibraryConnection(ctx);
    const post = async (endpoint, payload) => {
      const response = await handler(new Request('http://127.0.0.1/api/workdsh-library', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint, payload }) }));
      return { status: response.status, body: await response.json() };
    };
    const base64 = value => Buffer.from(new TextEncoder().encode(value)).toString('base64');

    const upload = await post('import', { name: '上传.md', base64: base64('# 上传'), operationId: 'source-upload' });
    const task = await post('import', { name: '产出.md', base64: base64('# 产出'), operationId: 'source-task', source: 'task', sourceTaskId: 'agent-session-1' });
    const created = await post('import', { name: '生成.md', base64: base64('# 生成'), operationId: 'source-created', source: 'created' });
    const forged = await post('import', { name: '伪造.md', base64: base64('# 伪造'), operationId: 'source-forged', source: 'admin', sourceTaskId: 7 });

    assert.equal(upload.body.value.asset.source, 'upload', 'omitted source stays the default upload');
    assert.equal(upload.body.value.asset.sourceTaskId, undefined);
    assert.equal(task.body.value.asset.source, 'task');
    assert.equal(task.body.value.asset.sourceTaskId, 'agent-session-1', 'task provenance reaches the stored asset');
    assert.equal(created.body.value.asset.source, 'created');
    assert.equal(forged.body.value.asset.source, 'upload', 'unknown source falls back instead of being persisted');
    assert.equal(forged.body.value.asset.sourceTaskId, undefined, 'non-string sourceTaskId is dropped');
    assert.deepEqual((await post('search', { query: '', sources: ['task'] })).body.value.map(hit => hit.name), ['产出.md'], 'the outputs view sees an interface-imported deliverable');
    assert.equal((await ctx.workdshLibrary.search(actor, '', { sources: ['task'] })).length, 1);
  } finally { if (ctx) await ctx.fiber.dispose(); await rm(root, { recursive: true, force: true }); }
});
