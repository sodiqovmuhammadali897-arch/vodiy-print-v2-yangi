import { describe, expect, it } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { EventEmitter } from "events";
import { photoProblem, imageFromClipboard } from "../src/lib/offerPhoto";
// eslint-disable-next-line @typescript-eslint/no-require-imports
const P = require("../meta-webhook/photos");

const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 7)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(60, 1)]);

describe("offer photos — server", () => {
  it("knows an image by its bytes, not its name", () => {
    expect(P.sniff(JPG)).toBe("image/jpeg");
    expect(P.sniff(PNG)).toBe("image/png");
    expect(P.sniff(Buffer.from("not an image at all"))).toBeNull();
  });
  it("who may upload", () => {
    expect(P.canUpload({ role: "admin" })).toBe(true);
    expect(P.canUpload({ role: "staff", staff: { permissions: { proposals: { edit: true } } } })).toBe(true);
    expect(P.canUpload({ role: "staff", staff: { permissions: {} } })).toBe(false);
    expect(P.canUpload({ role: "staff", staff: { permissions: { leads: { edit: true } } } })).toBe(true);
    expect(P.canUpload({ role: "staff", staff: { permissions: { leads: { view: true } } } })).toBe(false);
    expect(P.canUpload(null)).toBe(false);
  });

  // A tiny express stand-in: routes + a request that streams a body.
  const fakeApp = () => {
    const routes: Record<string, (req: unknown, res: unknown) => unknown> = {};
    return { routes, post: (p: string, h: never) => (routes[`POST ${p}`] = h), get: (p: string, h: never) => (routes[`GET ${p}`] = h) };
  };
  const fakeRes = () => {
    const r = { code: 200, body: null as unknown, headers: {} as Record<string, string>, file: "", sent: 0, headersSent: false };
    const res = {
      status: (c: number) => ((r.code = c), res),
      json: (b: unknown) => ((r.body = b), (r.headersSent = true), res),
      sendStatus: (c: number) => ((r.code = c), (r.headersSent = true), res),
      set: (k: string, v: string) => ((r.headers[k] = v), res),
      sendFile: (f: string) => ((r.file = f), (r.headersSent = true), res),
      get headersSent() { return r.headersSent; },
    };
    return { r, res };
  };
  const fakeReq = (body: Buffer, headers: Record<string, string> = {}) => {
    const req = new EventEmitter() as EventEmitter & { get: (k: string) => string; params: Record<string, string>; destroy: () => void };
    const h: Record<string, string> = { "content-length": String(body.length), ...headers };
    req.get = (k: string) => h[k.toLowerCase()] || "";
    req.params = {};
    req.destroy = () => undefined;
    setTimeout(() => {
      req.emit("data", body);
      req.emit("end");
    }, 0);
    return req;
  };

  it("keeps the file byte for byte and serves it back", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ph-"));
    const app = fakeApp();
    P.register(app, { dir, auth: async () => ({ role: "admin", email: "a@b.uz" }) });
    const { r, res } = fakeRes();
    await app.routes["POST /webhooks/photo"](fakeReq(JPG, { "x-file-name": "box.jpg" }), res);
    await new Promise((ok) => setTimeout(ok, 20));
    const body = r.body as { id: string; url: string; type: string; size: number };
    expect(body.type).toBe("image/jpeg");
    expect(body.url).toBe(`/webhooks/photo/${body.id}`);
    expect(fs.readFileSync(path.join(dir, body.id)).equals(JPG)).toBe(true);
    const g = fakeRes();
    app.routes["GET /webhooks/photo/:id"]({ params: { id: body.id } }, g.res);
    expect(g.r.headers["Content-Type"]).toBe("image/jpeg");
    expect(g.r.file).toBe(path.join(dir, body.id));
    const bad = fakeRes();
    app.routes["GET /webhooks/photo/:id"]({ params: { id: "../../etc/passwd" } }, bad.res);
    expect(bad.r.code).toBe(404);
  });

  it("refuses strangers and non-images", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ph-"));
    const app = fakeApp();
    P.register(app, { dir, auth: async () => null });
    const a = fakeRes();
    await app.routes["POST /webhooks/photo"](fakeReq(JPG), a.res);
    expect(a.r.code).toBe(403);
    const app2 = fakeApp();
    P.register(app2, { dir, auth: async () => ({ role: "admin", email: "a@b.uz" }) });
    const b = fakeRes();
    await app2.routes["POST /webhooks/photo"](fakeReq(Buffer.from("hello world, not a picture")), b.res);
    await new Promise((ok) => setTimeout(ok, 20));
    expect(b.r.code).toBe(415);
  });
});

describe("offer photos — app", () => {
  it("photoProblem", () => {
    expect(photoProblem({ type: "image/jpeg", size: 12_000_000 })).toBeNull();
    expect(photoProblem({ type: "application/pdf", size: 100 })).toMatch(/rasm emas/);
    expect(photoProblem({ type: "image/png", size: 41 * 1024 * 1024 })).toMatch(/40 MB/);
  });
  it("takes the first picture from the clipboard", () => {
    const file = new File([new Uint8Array([1, 2, 3])], "image.png", { type: "image/png" });
    const items = [
      { kind: "string", type: "text/plain", getAsFile: () => null },
      { kind: "file", type: "image/png", getAsFile: () => file },
    ] as unknown as DataTransferItemList;
    const got = imageFromClipboard(items);
    expect(got?.type).toBe("image/png");
    expect(got?.name).toMatch(/^rasm-\d+\.png$/);
    expect(imageFromClipboard([{ kind: "string", type: "text/plain", getAsFile: () => null }] as unknown as DataTransferItemList)).toBeNull();
  });
});
