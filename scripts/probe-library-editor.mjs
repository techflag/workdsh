/**
 * 资料库在线编辑器桥接浏览器探针。
 *
 * 在无 Host 的空白页里直接调用 office 的 mountLibraryEditor，断言资料库的
 * docx/xlsx/pptx 三种原件都被分派到对应编辑器，并遵守 sessionless 编辑器契约：
 * 未编辑时 save() 不导出、编辑后 save() 交回可解析的新字节、acknowledge() 推进
 * 基线、dispose() 清理挂载点。这是「打开→编辑→保存→生成新修订」链路里客户端
 * 那一半的真机证据；Host 侧 appendRevision（幂等 / 乐观并发 / 修订不可变）由
 * `probe:library` 走真实 Remote 覆盖，格式细节由各格式探针覆盖。
 * 产物写入 .artifacts/library-editor-probe/。
 */
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const out = fileURLToPath(new URL("../.artifacts/library-editor-probe/", import.meta.url));
await mkdir(out, { recursive: true });
const fixtures = fileURLToPath(new URL("../tests/fixtures/office-native/", import.meta.url));
const JSZip = createRequire(new URL("../packages/plugins/office/package.json", import.meta.url))("jszip");

const entry = out + "entry.tsx";
await writeFile(
  entry,
  `import { mountLibraryEditor } from ${JSON.stringify(fileURLToPath(new URL("../packages/plugins/office/src/runtime.tsx", import.meta.url)))};\n` +
    `(window as unknown as { mountLibraryEditor: unknown }).mountLibraryEditor = mountLibraryEditor;\n`,
);
const bundle = await build({
  entryPoints: [entry],
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: "es2022",
  jsx: "transform",
  logLevel: "silent",
  loader: { ".css": "text", ".ttf": "dataurl" },
  define: {
    "process.env.NODE_ENV": '"production"',
    __WORKDSH_PRESENTATION_ENABLED__: "true",
    __WORKDSH_SPREADSHEET_ENABLED__: "true",
  },
  plugins: [
    {
      name: "pdf-worker-source",
      setup(builder) {
        builder.onLoad({ filter: /pdf\.worker\.min\.mjs$/ }, async args => ({
          contents: await readFile(args.path, "utf8"),
          loader: "text",
        }));
      },
    },
    (await import("../scripts/build-pptx-native.mjs")).nativePptPlugin(),
  ],
});
const script = bundle.outputFiles[0].text;
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>html,body{margin:0;height:100%}#host{height:100%}</style></head>' +
  '<body><div id="host"></div><script src="/probe.js"></script></body></html>';

const kindBytes = {
  docx: await readFile(fixtures + "input.docx"),
  xlsx: await readFile(fixtures + "input.xlsx"),
  pptx: await readFile(fixtures + "input.pptx"),
};
// 每种格式挂载后各自命中的编辑器锚点，用于证明分派正确。
const anchors = {
  docx: '.wd-office-writing[contenteditable="true"]',
  xlsx: '[data-testid="office-spreadsheet"]',
  pptx: ".workdsh-ppt-editor",
};
const marker = "资料库探针新增段落";

const browser = await chromium.launch({ headless: true });
const result = { kinds: {} };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  // 127.0.0.1 是安全上下文，crypto.subtle 可用（导入 DOCX/PPTX 需要）。
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url === "http://127.0.0.1/") return route.fulfill({ contentType: "text/html", body: html });
    if (url === "http://127.0.0.1/probe.js") return route.fulfill({ contentType: "text/javascript", body: script });
    return route.abort();
  });
  await page.goto("http://127.0.0.1/");
  await page.waitForFunction(() => typeof window.mountLibraryEditor === "function", null, { timeout: 60_000 });

  for (const kind of ["docx", "xlsx", "pptx"]) {
    await page.evaluate(
      async ({ kind, bytes }) => {
        window.__handle?.dispose();
        window.__handle = await window.mountLibraryEditor(document.getElementById("host"), {
          assetId: "asset-" + kind,
          revisionId: "rev-1",
          name: "probe." + kind,
          kind,
          bytes: new Uint8Array(bytes),
        });
      },
      { kind, bytes: Array.from(kindBytes[kind]) },
    );
    await page.locator(anchors[kind]).first().waitFor({ timeout: 60_000 });
    // 未编辑时 save() 必须返回 undefined，不能凭空产生新修订。
    assert.equal(await page.evaluate(async () => (await window.__handle.save()) ?? null), null, `${kind}: 未编辑的 save() 不应导出字节`);
    await page.screenshot({ path: out + `editor-${kind}.png` });

    if (kind === "docx") {
      await page.locator(".wd-office-writing").click();
      await page.keyboard.press("ControlOrMeta+End");
      await page.keyboard.press("Enter");
      await page.keyboard.type(marker);
      assert.match(await page.locator(".wd-office-writing").innerText(), new RegExp(marker));
    }

    const saved = await page.evaluate(async () => {
      const bytes = await window.__handle.save();
      return bytes ? Array.from(bytes) : null;
    });
    if (kind === "docx") {
      assert.ok(saved && saved.length > 500, "docx: save() 未交回新字节");
      const xml = await (await JSZip.loadAsync(Buffer.from(saved))).file("word/document.xml").async("string");
      assert.match(xml, new RegExp(marker), "docx: 导出包应包含新输入文字");
      await writeFile(out + "saved.docx", Buffer.from(saved));
      result.kinds[kind] = { edited: true, savedBytes: saved.length };
    } else {
      // 表格与幻灯片的编辑动作由各自格式探针覆盖；这里只记录契约成立。
      result.kinds[kind] = { edited: false, cleanSave: true };
    }
    // acknowledge() 推进已保存基线后，未再编辑时不应重复导出字节。
    const afterAck = await page.evaluate(async () => {
      window.__handle.acknowledge();
      return (await window.__handle.save()) ?? null;
    });
    assert.equal(afterAck, null, `${kind}: acknowledge() 后未编辑仍重复导出`);
    // dispose 清理挂载点。
    const dispose = await page.evaluate(() => {
      window.__handle.dispose();
      const host = document.getElementById("host");
      return { children: host.children.length, html: host.innerHTML.length };
    });
    assert.deepEqual(dispose, { children: 0, html: 0 }, `${kind}: dispose() 未清理挂载点`);
    result.kinds[kind].dispose = dispose;
    console.log(`PASS: mountLibraryEditor 分派并遵守契约 ${kind}`);
  }
  // 非办公原件必须被拒绝，而不是静默落到 docx 分支。
  result.unknownKind = await page.evaluate(async bytes => {
    try {
      await window.mountLibraryEditor(document.getElementById("host"), {
        assetId: "a",
        revisionId: "r",
        name: "x.bin",
        kind: "pdf",
        bytes: new Uint8Array(bytes),
      });
      return "accepted";
    } catch (cause) {
      return cause instanceof Error ? cause.message : String(cause);
    }
  }, Array.from(kindBytes.docx));
  assert.notEqual(result.unknownKind, "accepted", "mountLibraryEditor 不应接受非 docx/xlsx/pptx 原件");
  console.log("PASS: mountLibraryEditor 拒绝非办公原件：" + result.unknownKind);

  assert.deepEqual(errors, []);
  result.pageErrors = errors;
  result.passed = true;
  await writeFile(out + "result.json", JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
