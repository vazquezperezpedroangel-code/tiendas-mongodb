import "dotenv/config";
import express from "express";
import mongoose from "mongoose";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const MONGO_URI = process.env.MONGO_URI;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!MONGO_URI) throw new Error("Falta MONGO_URI en variables de entorno");
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) throw new Error("ADMIN_PASSWORD debe tener al menos 12 caracteres");

app.disable("x-powered-by");
app.use(express.json({ limit: "12mb" }));
app.use(express.static(path.join(__dirname, "public")));
const { Schema, model } = mongoose;
mongoose.set("strictQuery", true);

const productLine = new Schema({
  name: { type: String, required: true, maxlength: 120 },
  qty: { type: Number, required: true, min: 1, max: 100 },
  price: { type: Number, required: true, min: 0 }
}, { _id: false });

const VoltioData = model("VoltioData", new Schema({
  key: { type: String, unique: true, required: true },
  images: { type: Schema.Types.Mixed, default: {} }
}, { timestamps: true }));

const VoltioOrder = model("VoltioOrder", new Schema({
  id: { type: String, unique: true, required: true, maxlength: 30 },
  at: { type: Number, default: Date.now },
  dom: { type: Boolean, default: false },
  tot: { type: Number, required: true, min: 0 },
  nom: { type: String, required: true, maxlength: 100 },
  phone: { type: String, required: true, maxlength: 20 },
  address: { type: String, maxlength: 250, default: "" },
  payment: { type: String, maxlength: 80, default: "" },
  items: { type: [productLine], validate: v => v.length > 0 }
}, { timestamps: true }));

const CasaStore = model("CasaStore", new Schema({
  key: { type: String, unique: true, required: true },
  v: { type: Number, default: 2 },
  cfg: { type: Schema.Types.Mixed, required: true },
  cats: { type: [Schema.Types.Mixed], default: [] },
  prods: { type: [Schema.Types.Mixed], default: [] },
  coupons: { type: [Schema.Types.Mixed], default: [] },
  fav: { type: Schema.Types.Mixed, default: {} },
  fo: { type: Number, default: 0, min: 0 }
}, { timestamps: true }));

const CasaOrder = model("CasaOrder", new Schema({
  f: { type: String, unique: true, required: true, maxlength: 24 },
  ts: { type: Number, default: Date.now },
  dt: { type: String, maxlength: 80, default: "" },
  n: { type: String, required: true, maxlength: 80 },
  tl: { type: String, maxlength: 20, default: "" },
  th: { type: String, maxlength: 100, default: "" },
  e: { type: String, maxlength: 40, default: "" },
  a: { type: String, maxlength: 200, default: "" },
  fd: { type: String, maxlength: 20, default: "" },
  sl: { type: String, maxlength: 40, default: "" },
  m: { type: String, maxlength: 60, default: "" },
  cash: { type: Number, default: 0, min: 0 },
  i: { type: [Schema.Types.Mixed], required: true },
  t: { type: Number, required: true, min: 0 },
  d: { type: Number, default: 0, min: 0 },
  sh: { type: Number, default: 0, min: 0 },
  c: { type: String, maxlength: 40, default: "" },
  nt: { type: String, maxlength: 200, default: "" },
  s: { type: String, enum: ["Nuevo", "Preparando", "Entregado", "Cancelado"], default: "Nuevo" },
  k: { type: String, maxlength: 20, default: "" }
}, { timestamps: true }));

const sessions = new Map();
function auth(req, res, next) {
  const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const expires = sessions.get(token);
  if (!token || !expires || expires < Date.now()) {
    if (token) sessions.delete(token);
    return res.status(401).json({ error: "Sesión de administrador requerida o expirada" });
  }
  next();
}
const attempts = new Map();
app.post("/api/admin/login", (req, res) => {
  const ip = req.ip;
  const a = attempts.get(ip) || { count: 0, until: 0 };
  if (a.until > Date.now()) return res.status(429).json({ error: "Demasiados intentos. Espera unos minutos." });
  const supplied = typeof req.body?.password === "string" ? req.body.password : "";
  const digest = x => crypto.createHash("sha256").update(x).digest();
  if (!crypto.timingSafeEqual(digest(supplied), digest(ADMIN_PASSWORD))) {
    a.count++;
    if (a.count >= 5) { a.count = 0; a.until = Date.now() + 5 * 60 * 1000; }
    attempts.set(ip, a);
    return res.status(401).json({ error: "Contraseña incorrecta" });
  }
  attempts.delete(ip);
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, Date.now() + 8 * 60 * 60 * 1000);
  res.json({ token });
});
app.post("/api/admin/logout", auth, (req, res) => {
  const token = req.headers.authorization.replace(/^Bearer\s+/i, "");
  sessions.delete(token);
  res.sendStatus(204);
});

app.get("/api/health", (_req, res) => { const connected = mongoose.connection.readyState === 1; res.status(connected ? 200 : 503).json({ ok: connected, database: connected ? "connected" : "disconnected" }); });

// Voltio: catálogo de imágenes público; datos personales de pedidos solo para administración.
app.get("/api/voltio", async (_req, res, next) => {
  try {
    const d = await VoltioData.findOne({ key: "main" }).lean();
    res.json({ images: d?.images || {} });
  } catch (e) { next(e); }
});
app.get("/api/voltio/orders", auth, async (_req, res, next) => {
  try { res.json(await VoltioOrder.find().sort({ createdAt: -1 }).limit(300).lean()); }
  catch (e) { next(e); }
});
app.put("/api/voltio/images", async (req, res, next) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body) ||
        Object.keys(req.body).length > 500 ||
        Object.values(req.body).some(v => typeof v !== "string" || v.length > 3_000_000))
      return res.status(400).json({ error: "Formato de imágenes inválido o demasiado grande" });
    await VoltioData.findOneAndUpdate({ key: "main" }, { $set: { images: req.body } }, { upsert: true, runValidators: true });
    res.sendStatus(204);
  } catch (e) { next(e); }
});
app.post("/api/voltio/orders", async (req, res, next) => {
  try {
    const o = req.body;
    if (!o?.id || !Array.isArray(o.items) || !o.items.length || o.items.length > 50 ||
        !Number.isFinite(+o.tot) || +o.tot < 0 || !String(o.nom || "").trim() || !String(o.phone || "").trim())
      return res.status(400).json({ error: "Pedido inválido" });
    await VoltioOrder.create({
      id: String(o.id), at: +o.at || Date.now(), dom: !!o.dom, tot: +o.tot,
      nom: String(o.nom).slice(0, 100), phone: String(o.phone).slice(0, 20),
      address: String(o.address || "").slice(0, 250), payment: String(o.payment || "").slice(0, 80),
      items: o.items.map(x => ({
        name: String(x.name || "").slice(0, 120),
        qty: Math.max(1, Math.min(100, Math.floor(+x.qty || 1))),
        price: Math.max(0, +x.price || 0)
      }))
    });
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e?.code === 11000) return res.status(409).json({ error: "El pedido ya existe" });
    next(e);
  }
});

// Casa Marea: la ruta pública nunca entrega pedidos ni información de administración.
app.get("/api/casa/state", async (_req, res, next) => {
  try {
    const d = await CasaStore.findOne({ key: "main" }).lean();
    if (!d) return res.json(null);
    res.json({ v: d.v, cfg: d.cfg, cats: d.cats, prods: d.prods, coupons: d.coupons, fav: d.fav, fo: d.fo });
  } catch (e) { next(e); }
});
app.get("/api/casa/admin", auth, async (_req, res, next) => {
  try {
    const [d, orders] = await Promise.all([
      CasaStore.findOne({ key: "main" }).lean(),
      CasaOrder.find().sort({ createdAt: -1 }).limit(300).lean()
    ]);
    res.json({ state: d ? { v: d.v, cfg: d.cfg, cats: d.cats, prods: d.prods, coupons: d.coupons, fav: d.fav, fo: d.fo } : null, orders });
  } catch (e) { next(e); }
});
app.put("/api/casa/state", auth, async (req, res, next) => {
  try {
    const s = req.body;
    if (!Array.isArray(s?.cats) || !Array.isArray(s?.prods) || !s?.cfg ||
        s.cats.length > 100 || s.prods.length > 2000 ||
        (s.coupons && (!Array.isArray(s.coupons) || s.coupons.length > 300)))
      return res.status(400).json({ error: "Datos de tienda inválidos" });
    const doc = { key: "main", v: 2, cfg: s.cfg, cats: s.cats, prods: s.prods,
      coupons: s.coupons || [], fav: s.fav || {}, fo: Math.max(0, +s.fo || 0) };
    await CasaStore.findOneAndUpdate({ key: "main" }, { $set: doc }, { upsert: true, runValidators: true });
    res.json({ ok: true });
  } catch (e) { next(e); }
});
app.post("/api/casa/track", async (req, res, next) => {
  try {
    const f = String(req.body?.f || "").slice(0, 24);
    const th = String(req.body?.th || "").slice(0, 100);
    const o = await CasaOrder.findOne({ f, th }).lean();
    if (!o) return res.status(404).json({ error: "Pedido no encontrado" });
    res.json({ f: o.f, dt: o.dt, t: o.t, d: o.d, sh: o.sh, fd: o.fd, sl: o.sl, s: o.s });
  } catch (e) { next(e); }
});
app.patch("/api/casa/orders/:id", auth, async (req, res, next) => {
  try {
    const allowed = ["Nuevo", "Preparando", "Entregado", "Cancelado"];
    if (!allowed.includes(req.body?.status)) return res.status(400).json({ error: "Estado inválido" });
    const previous = await CasaOrder.findOne({ f: req.params.id });
    if (!previous) return res.status(404).json({ error: "Pedido no encontrado" });
    const nextStatus = req.body.status;
    if (nextStatus === "Cancelado" && previous.s !== "Cancelado") {
      const store = await CasaStore.findOne({ key: "main" });
      if (store) {
        for (const line of previous.i) {
          const productId = Array.isArray(line) ? String(line[3] || "") : "";
          const qty = Array.isArray(line) ? Math.max(0, +line[1] || 0) : 0;
          const product = store.prods.find(p => p.id === productId);
          if (product && qty && product.st != null) product.st += qty;
        }
        store.markModified("prods");
        await store.save();
      }
    }
    previous.s = nextStatus;
    await previous.save();
    res.json({ ok: true });
  } catch (e) { next(e); }
});
app.post("/api/casa/orders", async (req, res, next) => {
  try {
    const o = req.body;
    if (!o?.f || !Array.isArray(o.i) || !o.i.length || o.i.length > 50 ||
        !Number.isFinite(+o.t) || !Number.isFinite(+o.d) || !Number.isFinite(+o.sh) ||
        +o.t < 0 || +o.d < 0 || +o.sh < 0 || !String(o.n || "").trim())
      return res.status(400).json({ error: "Pedido inválido" });
    await CasaOrder.create({
      f: String(o.f).slice(0, 24), ts: +o.ts || Date.now(),
      dt: String(o.dt || "").slice(0, 80), n: String(o.n).slice(0, 80),
      tl: String(o.tl || "").slice(0, 20), th: String(o.th || "").slice(0, 100),
      e: String(o.e || "").slice(0, 40), a: String(o.a || "").slice(0, 200),
      fd: String(o.fd || "").slice(0, 20), sl: String(o.sl || "").slice(0, 40),
      m: String(o.m || "").slice(0, 60), cash: Math.max(0, +o.cash || 0),
      i: o.i.slice(0, 50), t: +o.t, d: +o.d, sh: +o.sh,
      c: String(o.c || "").slice(0, 40), nt: String(o.nt || "").slice(0, 200),
      s: "Nuevo", k: String(o.k || "").slice(0, 20)
    });
    const store = await CasaStore.findOne({ key: "main" });
    if (store) {
      for (const line of o.i.slice(0, 50)) {
        const productId = Array.isArray(line) ? String(line[3] || "") : "";
        const qty = Array.isArray(line) ? Math.max(0, +line[1] || 0) : 0;
        const product = store.prods.find(p => p.id === productId);
        if (product && qty) {
          if (product.st != null) product.st = Math.max(0, product.st - qty);
          product.sold = Math.max(0, +product.sold || 0) + qty;
        }
      }
      store.markModified("prods");
      await store.save();
    }
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e?.code === 11000) return res.status(409).json({ error: "El pedido ya existe" });
    next(e);
  }
});
app.get("/", (_req, res) => res.redirect("/voltio.html"));
app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Error interno del servidor" });
});
await mongoose.connect(MONGO_URI);
console.log("MongoDB conectado");
app.listen(PORT, "0.0.0.0", () => console.log(`Tiendas disponibles en puerto ${PORT}`));
