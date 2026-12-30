// Local-only media simulator and same-origin preview proxy. No Cloudinary credentials.
import http from "node:http";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { isIPv4 } from "node:net";
import sharp from "sharp";

const { PREVIEW_TOKEN: token, PREVIEW_IP: ip } = process.env;
if (!token || token.length < 32 || !isIPv4(ip)) throw new Error("Missing preview configuration");
const hosts = ["localhost", "127.0.0.1", ip].map(h => h + ":3013");
const spring = "http://127.0.0.1:8113";
const tickets = new Map();
const assets = new Map();
const samples = readdirSync(new URL("../public/dev/", import.meta.url)).filter(f => f.endsWith(".jpeg"));
const variants = { thumbnail: 480, card: 1280, display: 2048 };
const digest = value => createHash("sha256").update(value).digest("hex");
const error = (res, status) => res.writeHead(status, { "Cache-Control": "no-store" }).end();

// Separate loopback-only channel used by Spring for verification and deletion.
http.createServer((req, res) => {
  if (req.headers.authorization !== "Bearer " + token) return error(res, 403);
  const id = new URL(req.url, spring).searchParams.get("id");
  const item = assets.get(id);
  if (!item) return error(res, 404);
  if (req.method === "DELETE") {
    assets.delete(id);
    return res.writeHead(204).end();
  }
  if (req.method !== "GET") return error(res, 405);
  res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(item.metadata));
}).listen(8214, "127.0.0.1");

function binding(req) {
  const { cookie, origin, host, "x-csrf-token": csrf } = req.headers;
  if (cookie && csrf && origin === "http://" + host) return digest([cookie, origin, csrf].join("\n"));
}

async function upload(req, res) {
  const key = req.headers["x-preview-ticket"];
  const ticket = tickets.get(key);
  if (!ticket || !ticket.binding || binding(req) !== ticket.binding || Date.parse(ticket.expiresAt) <= Date.now())
    return error(res, 403);
  tickets.delete(key);
  const session = await fetch(spring + "/api/v1/admin/session", { headers: { cookie: req.headers.cookie } });
  if (!session.ok) return error(res, 401);
  const length = Number(req.headers["content-length"]);
  if (!length || length > 52428800 + 16384) return error(res, 413);
  const form = await new Request(spring, { method: "POST", headers: req.headers, body: req, duplex: "half" }).formData();
  const expected = {
    public_id: ticket.publicId, api_key: ticket.apiKey, timestamp: ticket.timestamp,
    upload_preset: ticket.uploadPreset, type: "private", overwrite: false, signature: key,
  };
  if (Object.entries(expected).some(([k,v]) => form.get(k) !== String(v)) || assets.has(ticket.publicId))
    return error(res, 403);
  const file = form.get("file");
  if (!file?.size || file.size > 52428800) return error(res, 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  const image = sharp(bytes, { limitInputPixels: 80000000 });
  const { format, width, height, orientation } = await image.metadata();
  if (!["jpeg","png","webp","heif"].includes(format)) return error(res, 415);
  const images = {};
  for (const [name, size] of Object.entries(variants)) {
    images[name] = await image.clone().rotate().resize(size, size, { fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 85 }).toBuffer();
  }
  const metadata = {
    publicId: ticket.publicId, resourceType: "image", deliveryType: "private",
    format, bytes: file.size, width: orientation >= 5 ? height : width, height: orientation >= 5 ? width : height,
  };
  assets.set(ticket.publicId, { metadata, images });
  res.writeHead(201).end();
}

// Every read checks current Spring visibility. Private variants require the admin session.
async function readImage(req, res, id, variant) {
  let response = await fetch(spring + "/api/v1/photos/" + id);
  if (response.status === 404 && req.headers.cookie) {
    response = await fetch(spring + "/api/v1/admin/photos/" + id, { headers: { cookie: req.headers.cookie } });
  }
  if (!response.ok) return error(res, 404);
  const photo = await response.json();
  const hash = photo.image.cardUrl.split("/").at(-2);
  const asset = [...assets.values()].find(a => digest(a.metadata.publicId) === hash);
  if (!asset) return error(res, 404);
  res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" }).end(asset.images[variant]);
}

function previewImages(value) {
  if (!value || typeof value !== "object") return;
  if (value.image?.cardUrl?.startsWith("https://images.example.test/")) {
    const key = value.image.cardUrl.split("/").at(-2);
    const sample = { "orange-steel-over-water": 2, "blue-hour-crossing": 4, "quiet-courtyard": 1,
      "tetrapod-smile": 3, "rust-geometry": 0, "neon-suspension": 4, "concrete-shore-study": 3,
      "city-veins-at-night": 1 }[key] ?? 2;
    for (const name of Object.keys(variants)) {
      value.image[name + "Url"] = /^[0-9a-f]{64}$/.test(key)
        ? "/_preview/" + value.id + "/" + name + ".jpg" : "/dev/" + samples[sample];
    }
  }
  Object.values(value).forEach(previewImages);
}

function proxy(req, res) {
  if (!hosts.includes(req.headers.host) && req.headers.host !== "127.0.0.1:8213") return error(res, 403);
  if (req.method === "POST" && req.url === "/_preview/upload")
    return upload(req,res).catch(() => error(res, 422));
  const match = req.url.match(/^\/_preview\/([a-f0-9-]{36})\/(thumbnail|card|display)\.jpg$/);
  if (match && req.method === "GET") return readImage(req,res,match[1],match[2]).catch(() => error(res, 502));
  const api = req.url.startsWith("/api/v1/");
  if (!api) res.setHeader("Content-Security-Policy","connect-src 'self'; media-src 'self' blob:; img-src 'self' blob: data:");
  const out = http.request({
    hostname: "127.0.0.1", port: api ? 8113 : 3114, method: req.method, path: req.url,
    headers: { ...req.headers, "accept-encoding": "identity" },
  }, upstream => {
    if (!api || !upstream.headers["content-type"]?.includes("json")) {
      res.writeHead(upstream.statusCode, upstream.headers);
      return upstream.pipe(res);
    }
    const chunks = [];
    upstream.on("data", chunk => chunks.push(chunk));
    upstream.on("end", () => {
      try {
        const data = JSON.parse(Buffer.concat(chunks).toString());
        if (req.url === "/api/v1/admin/uploads/signature" && upstream.statusCode === 200) {
          if (data.cloudName !== "development-cloud" || data.type !== "private" || data.overwrite !== false)
            return error(res, 503);
          tickets.set(data.signature, { ...data, binding: binding(req) });
          setTimeout(() => tickets.delete(data.signature), 120000).unref();
        }
        previewImages(data);
        delete upstream.headers["content-length"];
        delete upstream.headers["transfer-encoding"];
        res.writeHead(upstream.statusCode, upstream.headers).end(JSON.stringify(data));
      } catch { error(res, 502); }
    });
  });
  out.on("error", () => error(res, 502));
  req.pipe(out);
}

http.createServer(proxy).listen(8213, "127.0.0.1");
for (const host of ["127.0.0.1","::1",ip]) http.createServer(proxy).listen(3013,host);
