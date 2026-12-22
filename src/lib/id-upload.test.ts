import { afterEach, expect, it, vi } from "vitest";
import { idFileMessage, maxIdBytes, prepareIdUpload } from "./id-upload";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function photo(size: number) {
  return new File([new Uint8Array(size)], "id.png", { type: "image/png" });
}

it("keeps small IDs intact and enforces the source file limit", async () => {
  const small = photo(1024);
  expect(await prepareIdUpload(small)).toBe(small);
  await expect(prepareIdUpload(photo(maxIdBytes + 1))).rejects.toThrow(idFileMessage);
});

it("resizes large photos proportionally and retries JPEG encoding within the request budget", async () => {
  vi.stubGlobal("Image", class {
    naturalWidth = 4000;
    naturalHeight = 3000;
    async decode() {}
  });
  const revoke = vi.spyOn(URL, "revokeObjectURL");
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ fillRect: vi.fn(), drawImage: vi.fn() }),
    toBlob: vi.fn((send: BlobCallback, type: string, quality: number) => {
      send(new Blob([new Uint8Array(quality > 0.9 ? 4000000 : 2000000)], { type }));
    }),
  };
  vi.stubGlobal("document", { createElement: () => canvas });
  const result = await prepareIdUpload(photo(maxIdBytes));
  expect(result.size).toBe(2000000);
  expect(result.type).toBe("image/jpeg");
  expect(canvas).toMatchObject({ width: 1800, height: 1350 });
  expect(canvas.toBlob).toHaveBeenCalledTimes(2);
  expect(revoke).toHaveBeenCalledOnce();
});
