import test from "node:test";
import assert from "node:assert/strict";
import {
  MATERIAL_PREVIEW_TYPES,
  formatMaterialFileSize,
  resolveMaterialPreviewType,
  resolveMaterialPreviewViewState,
  type MaterialPreviewInfo,
} from "./materialPreview.ts";

const info = (over: Partial<MaterialPreviewInfo> = {}): MaterialPreviewInfo => ({
  materialId: "11111111-1111-4111-8111-111111111111",
  type: "pdf",
  title: "素材标题",
  originalFilename: "a.pdf",
  fileSize: 100,
  mimeType: "application/pdf",
  fileUrl: "https://static.kingswayvideo.com/a.pdf",
  userid: "sf472ab8b6",
  ...over,
});

test("maps pdf, audio and image, and rejects other types", () => {
  assert.equal(resolveMaterialPreviewType("pdf"), "pdf");
  assert.equal(resolveMaterialPreviewType("audio"), "audio");
  assert.equal(resolveMaterialPreviewType("image"), "image");
  assert.deepEqual([...MATERIAL_PREVIEW_TYPES], ["pdf", "audio", "image"]);
  assert.equal(resolveMaterialPreviewType("video"), null);
  assert.equal(resolveMaterialPreviewType("html"), null);
  assert.equal(resolveMaterialPreviewType(""), null);
  assert.equal(resolveMaterialPreviewType(null), null);
});

test("view state priority is error, then loading, then missing or ready", () => {
  assert.equal(resolveMaterialPreviewViewState({ loading: true, info: null }), "loading");
  assert.equal(
    resolveMaterialPreviewViewState({ loading: true, error: new Error("boom"), info: null }),
    "error",
  );
  assert.equal(resolveMaterialPreviewViewState({ info: null }), "missing");
  assert.equal(
    resolveMaterialPreviewViewState({ info: info({ type: "video" }) }),
    "unsupported",
  );
  for (const type of ["pdf", "audio", "image"]) {
    assert.equal(resolveMaterialPreviewViewState({ info: info({ type }) }), "ready");
  }
});

test("formats file size", () => {
  assert.equal(formatMaterialFileSize(0), "-");
  assert.equal(formatMaterialFileSize(1536), "1.50 KB");
});
