import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { saveWatermark } from "@/services/storage/watermark";
const upsert = vi.hoisted(() => vi.fn());
const put = vi.hoisted(() => vi.fn());
const discard = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: { userWatermark: { upsert } } }));
vi.mock("@/services/storage/r2-storage", () => ({
  createStorageKey: () => "clinica-full/images/user-a/image.png",
  putPrivateObject: put, discardUncommittedObject: discard,
}));

describe("watermark storage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    put.mockResolvedValue(undefined);
    upsert.mockResolvedValue({ updatedAt: new Date() });
  });
  it("normalizes JPEG bytes to a bounded PNG before persisting the reference", async () => {
    const source = await sharp({ create: { width: 1500, height: 900, channels: 3, background: "#008877" } }).jpeg().toBuffer();
    await saveWatermark("user-a", new File([new Uint8Array(source)], "logo.jpg", { type: "image/jpeg" }));
    const uploaded = put.mock.calls[0]?.[0];
    expect(uploaded.contentType).toBe("image/png");
    const metadata = await sharp(uploaded.body).metadata();
    expect(metadata.format).toBe("png");
    expect(metadata.width).toBeLessThanOrEqual(1200);
    expect(metadata.height).toBeLessThanOrEqual(600);
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "user-a" } }));
  });
  it("rejects an SVG masquerading as PNG without uploading it", async () => {
    await expect(saveWatermark("user-a", new File(["<svg></svg>"], "logo.png", { type: "image/png" }))).rejects.toMatchObject({ code: "VALIDATION" });
    expect(put).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });
});
