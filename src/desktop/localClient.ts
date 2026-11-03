// Desktop (offline) replacement for the online backend client.
// Used only in the "desktop" build via a Vite alias. Stores everything on this PC.
import seed from "./seed.json";

type Row = Record<string, any>;
type Store = { tables: Record<string, Row[]>; meta: Row };

declare global {
  interface Window {
    idbaseDesktop?: {
      loadSync: () => string | null;
      save: (json: string) => void;
      writeFile: (path: string, data: ArrayBuffer) => Promise<void>;
      removeFile: (path: string) => Promise<void>;
    };
  }
}

const LOCAL_USER_ID = "00000000-0000-0000-0000-00000000a11e";
const bridge = typeof window !== "undefined" ? window.idbaseDesktop : undefined;
const LS_KEY = "idbase-desktop-store";

const DEFAULTS: Record<string, Row> = {
  patients: { surname: "", ward: "", bed: "", diagnosis: "", discharged_at: null, discharge_type: null, team_id: null },
  tasks: { description: "", priority: "medium", status: "todo", tags: [] },
  consults: { reason: "", status: "pending", tags: [], antibiotic_timeline: [], microbiology: [], investigations: [], radiology: [], updates: [] },
  microbiology_cultures: { specimen_type: "", organism: "", status: "pending", notes: "" },
  microbiology_sensitivities: { result: "S" },
  microbiology_organisms: { name: "" },
  radiology_results: { investigation_type: "", result: "", status: "normal" },
  patient_notes: { content: "" },
  photos: { file_name: "" },
  outpatient_list_entries: { list_type: "monday_clinic", mop_timeframe: null, patient_id: null },
  user_roles: { role: "FY" },
  team_members: { role: "member" },
  profiles: { full_name: "", email: "" },
};

// child table -> [fk column, behaviour] when the parent is deleted
const RELATIONS: { child: string; fk: string; parent: string; onDelete: "cascade" | "null" }[] = [];
const CASCADE_PATIENT = ["blood_results", "patient_notes", "photos", "microbiology_cultures", "radiology_results", "admissions", "discharge_letters", "outpatient_visits"];
CASCADE_PATIENT.forEach((c) => RELATIONS.push({ child: c, fk: "patient_id", parent: "patients", onDelete: "cascade" }));
RELATIONS.push(
  { child: "tasks", fk: "patient_id", parent: "patients", onDelete: "null" },
  { child: "outpatient_list_entries", fk: "patient_id", parent: "patients", onDelete: "null" },
  { child: "microbiology_organisms", fk: "culture_id", parent: "microbiology_cultures", onDelete: "cascade" },
  { child: "microbiology_sensitivities", fk: "culture_id", parent: "microbiology_cultures", onDelete: "cascade" },
  { child: "microbiology_sensitivities", fk: "organism_id", parent: "microbiology_organisms", onDelete: "cascade" },
  { child: "patients", fk: "team_id", parent: "teams", onDelete: "null" },
);

function uuid() {
  return crypto.randomUUID();
}
const nowIso = () => new Date().toISOString();

function initialStore(): Store {
  const t = new Date().toISOString();
  const s = seed as Record<string, Row[]>;
  return {
    meta: { user_metadata: { full_name: "", name_prefix: "Dr" } },
    tables: {
      teams: s.teams.map((x) => ({ ...x, created_by: LOCAL_USER_ID })),
      team_members: s.teams.map((x) => ({ id: uuid(), team_id: x.id, user_id: LOCAL_USER_ID, role: "admin", created_at: t })),
      blood_test_ranges: s.blood_test_ranges,
      blood_test_group_overrides: s.blood_test_group_overrides.map((x) => ({ ...x, created_by: LOCAL_USER_ID })),
      profiles: [{ id: uuid(), user_id: LOCAL_USER_ID, full_name: "", email: "local@this-pc", created_at: t, updated_at: t }],
      user_roles: [{ id: uuid(), user_id: LOCAL_USER_ID, role: "Consultant", created_at: t }],
    },
  };
}

function load(): Store {
  try {
    const raw = bridge ? bridge.loadSync() : localStorage.getItem(LS_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error("Could not read local data", e);
  }
  const s = initialStore();
  persistNow(s);
  return s;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function persistNow(s: Store) {
  const json = JSON.stringify(s);
  if (bridge) bridge.save(json);
  else localStorage.setItem(LS_KEY, json);
}
function persist() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => persistNow(store), 150);
}
if (typeof window !== "undefined") window.addEventListener("beforeunload", () => persistNow(store));

const store: Store = load();
const table = (name: string) => (store.tables[name] ||= []);
const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

// ---------- select parsing / embedding ----------
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
const singular = (t: string) => {
  const last = t.split("_").pop()!;
  return [t.replace(/s$/, ""), last.replace(/s$/, "")];
};

function project(tbl: string, row: Row, cols: string): Row {
  const parts = splitTop(cols || "*");
  const out: Row = {};
  for (const p of parts) {
    const m = p.match(/^(?:(\w+):)?(\w+)(?:!\w+)?\((.*)\)$/s);
    if (m) {
      const [, alias, rel, inner] = m;
      const key = alias || rel;
      // one-to-many: child has fk to this table
      const fkCandidates = singular(tbl).map((x) => `${x}_id`);
      const children = table(rel);
      const fk = fkCandidates.find((f) => children.some((c) => f in c));
      if (fk) {
        out[key] = children.filter((c) => c[fk] === row.id).map((c) => project(rel, c, inner));
      } else {
        // many-to-one: this row has fk to rel
        const ownFk = singular(rel).map((x) => `${x}_id`).find((f) => f in row);
        const parent = ownFk ? children.find((c) => c.id === row[ownFk]) : undefined;
        out[key] = ownFk ? (parent ? project(rel, parent, inner) : null) : [];
      }
    } else if (p === "*") Object.assign(out, row);
    else {
      const [name, alias] = p.split(":").reverse() as [string, string?];
      out[alias || name] = row[name] ?? null;
    }
  }
  return clone(out);
}

// ---------- filters ----------
type Filter = (r: Row) => boolean;
const likeRe = (p: string, ci: boolean) =>
  new RegExp("^" + String(p).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".") + "$", ci ? "is" : "s");
const cmp = (a: any, b: any) => (a == null ? -1 : b == null ? 1 : a < b ? -1 : a > b ? 1 : 0);
function makeFilter(col: string, op: string, val: any): Filter {
  switch (op) {
    case "eq": return (r) => r[col] == val; // loose to match "1" vs 1
    case "neq": return (r) => r[col] != val;
    case "gt": return (r) => r[col] != null && r[col] > val;
    case "gte": return (r) => r[col] != null && r[col] >= val;
    case "lt": return (r) => r[col] != null && r[col] < val;
    case "lte": return (r) => r[col] != null && r[col] <= val;
    case "in": {
      const arr = Array.isArray(val) ? val : String(val).replace(/^\(|\)$/g, "").split(",");
      return (r) => arr.includes(r[col]);
    }
    case "is": return (r) => (val === null || val === "null" ? r[col] == null : r[col] === val);
    case "like": return (r) => r[col] != null && likeRe(val, false).test(String(r[col]));
    case "ilike": return (r) => r[col] != null && likeRe(val, true).test(String(r[col]));
    case "contains": return (r) => Array.isArray(r[col]) && (Array.isArray(val) ? val : [val]).every((v) => r[col].includes(v));
    default: return () => true;
  }
}
function parseOr(expr: string): Filter {
  const parts = splitTop(expr).map((p) => {
    const [col, op, ...rest] = p.split(".");
    return makeFilter(col, op, rest.join("."));
  });
  return (r) => parts.some((f) => f(r));
}

const ok = (data: any, count?: number | null) => ({ data, error: null, count: count ?? null, status: 200, statusText: "OK" });
const fail = (message: string) => ({ data: null, error: { message, code: "LOCAL", details: "", hint: "" }, count: null, status: 400, statusText: "Error" });

class Query implements PromiseLike<any> {
  private op: "select" | "insert" | "update" | "upsert" | "delete" = "select";
  private cols = "*";
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean; nullsFirst?: boolean }[] = [];
  private lim: number | null = null;
  private rng: [number, number] | null = null;
  private mode: "many" | "single" | "maybe" = "many";
  private payload: any;
  private opts: any = {};
  private countMode = false;
  private head = false;
  constructor(private tbl: string) {}

  select(cols = "*", o: any = {}) {
    this.cols = cols;
    if (o.count) this.countMode = true;
    if (o.head) this.head = true;
    return this;
  }
  insert(v: any) { this.op = "insert"; this.payload = v; return this; }
  upsert(v: any, o: any = {}) { this.op = "upsert"; this.payload = v; this.opts = o; return this; }
  update(v: any) { this.op = "update"; this.payload = v; return this; }
  delete() { this.op = "delete"; return this; }

  eq(c: string, v: any) { this.filters.push(makeFilter(c, "eq", v)); return this; }
  neq(c: string, v: any) { this.filters.push(makeFilter(c, "neq", v)); return this; }
  gt(c: string, v: any) { this.filters.push(makeFilter(c, "gt", v)); return this; }
  gte(c: string, v: any) { this.filters.push(makeFilter(c, "gte", v)); return this; }
  lt(c: string, v: any) { this.filters.push(makeFilter(c, "lt", v)); return this; }
  lte(c: string, v: any) { this.filters.push(makeFilter(c, "lte", v)); return this; }
  in(c: string, v: any[]) { this.filters.push(makeFilter(c, "in", v)); return this; }
  is(c: string, v: any) { this.filters.push(makeFilter(c, "is", v)); return this; }
  like(c: string, v: string) { this.filters.push(makeFilter(c, "like", v)); return this; }
  ilike(c: string, v: string) { this.filters.push(makeFilter(c, "ilike", v)); return this; }
  contains(c: string, v: any) { this.filters.push(makeFilter(c, "contains", v)); return this; }
  match(o: Row) { Object.entries(o).forEach(([c, v]) => this.eq(c, v)); return this; }
  not(c: string, op: string, v: any) { const f = makeFilter(c, op, v); this.filters.push((r) => !f(r)); return this; }
  or(expr: string) { this.filters.push(parseOr(expr)); return this; }
  filter(c: string, op: string, v: any) { this.filters.push(makeFilter(c, op, v)); return this; }
  order(col: string, o: { ascending?: boolean; nullsFirst?: boolean } = {}) { this.orders.push({ col, asc: o.ascending !== false, nullsFirst: o.nullsFirst }); return this; }
  limit(n: number) { this.lim = n; return this; }
  range(a: number, b: number) { this.rng = [a, b]; return this; }
  single() { this.mode = "single"; return this; }
  maybeSingle() { this.mode = "maybe"; return this; }
  abortSignal() { return this; }

  private matching(): Row[] {
    return table(this.tbl).filter((r) => this.filters.every((f) => f(r)));
  }

  private finish(rows: Row[]) {
    let out = rows.slice();
    if (this.orders.length) {
      out.sort((a, b) => {
        for (const o of this.orders) {
          const av = a[o.col], bv = b[o.col];
          if (av == null || bv == null) {
            if (av == null && bv == null) continue;
            const nf = o.nullsFirst ?? !o.asc;
            return (av == null ? -1 : 1) * (nf ? 1 : -1);
          }
          const c = cmp(av, bv);
          if (c) return o.asc ? c : -c;
        }
        return 0;
      });
    }
    const total = out.length;
    if (this.rng) out = out.slice(this.rng[0], this.rng[1] + 1);
    if (this.lim != null) out = out.slice(0, this.lim);
    const data = out.map((r) => project(this.tbl, r, this.cols));
    if (this.head) return ok(null, total);
    if (this.mode === "single") return data.length === 1 ? ok(data[0], total) : fail(data.length ? "Multiple rows returned" : "No rows found");
    if (this.mode === "maybe") return data.length > 1 ? fail("Multiple rows returned") : ok(data[0] ?? null, total);
    return ok(data, this.countMode ? total : null);
  }

  private withDefaults(v: Row): Row {
    const t = nowIso();
    const row: Row = { ...(DEFAULTS[this.tbl] || {}), created_at: t, updated_at: t, ...clone(v) };
    if (!row.id) row.id = uuid();
    if (this.tbl === "microbiology_cultures" && !row.specimen_date) row.specimen_date = t.slice(0, 10);
    return row;
  }

  private cascade(tbl: string, ids: string[]) {
    for (const rel of RELATIONS.filter((r) => r.parent === tbl)) {
      const rows = table(rel.child);
      if (rel.onDelete === "null") rows.forEach((r) => { if (ids.includes(r[rel.fk])) r[rel.fk] = null; });
      else {
        const gone = rows.filter((r) => ids.includes(r[rel.fk]));
        if (!gone.length) continue;
        store.tables[rel.child] = rows.filter((r) => !ids.includes(r[rel.fk]));
        this.cascade(rel.child, gone.map((g) => g.id));
      }
    }
  }

  private exec() {
    try {
      const rows = table(this.tbl);
      switch (this.op) {
        case "select":
          return this.finish(this.matching());
        case "insert": {
          const list = (Array.isArray(this.payload) ? this.payload : [this.payload]).map((v) => this.withDefaults(v));
          rows.push(...list);
          persist();
          return this.finish(list);
        }
        case "upsert": {
          const keys: string[] = (this.opts.onConflict || "id").split(",").map((s: string) => s.trim());
          const list = Array.isArray(this.payload) ? this.payload : [this.payload];
          const result: Row[] = [];
          for (const v of list) {
            const existing = rows.find((r) => keys.every((k) => v[k] !== undefined && r[k] == v[k]));
            if (existing) {
              if (!this.opts.ignoreDuplicates) Object.assign(existing, clone(v), { updated_at: nowIso() });
              result.push(existing);
            } else {
              const n = this.withDefaults(v);
              rows.push(n);
              result.push(n);
            }
          }
          persist();
          return this.finish(result);
        }
        case "update": {
          const hit = this.matching();
          hit.forEach((r) => Object.assign(r, clone(this.payload), "updated_at" in r ? { updated_at: nowIso() } : {}));
          persist();
          return this.finish(hit);
        }
        case "delete": {
          const hit = this.matching();
          const ids = hit.map((r) => r.id);
          store.tables[this.tbl] = rows.filter((r) => !hit.includes(r));
          this.cascade(this.tbl, ids);
          persist();
          return this.finish(hit);
        }
      }
    } catch (e: any) {
      return fail(e?.message || String(e));
    }
  }

  then<A = any, B = never>(res?: ((v: any) => A | PromiseLike<A>) | null, rej?: ((e: any) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.exec()).then(res, rej);
  }
}

// ---------- auth (single local user, always signed in) ----------
type AuthCb = (event: string, session: any) => void;
const authListeners = new Set<AuthCb>();
const currentUser = () => ({
  id: LOCAL_USER_ID,
  email: "local@this-pc",
  aud: "authenticated",
  role: "authenticated",
  app_metadata: {},
  user_metadata: clone(store.meta.user_metadata || {}),
  created_at: "2026-01-01T00:00:00Z",
});
const currentSession = () => ({ access_token: "local", refresh_token: "local", token_type: "bearer", expires_in: 1e9, expires_at: 9e9, user: currentUser() });

const auth = {
  getSession: async () => ({ data: { session: currentSession() }, error: null }),
  getUser: async () => ({ data: { user: currentUser() }, error: null }),
  onAuthStateChange: (cb: AuthCb) => {
    authListeners.add(cb);
    setTimeout(() => cb("INITIAL_SESSION", currentSession()), 0);
    return { data: { subscription: { unsubscribe: () => authListeners.delete(cb) } } };
  },
  signInWithPassword: async () => ({ data: { session: currentSession(), user: currentUser() }, error: null }),
  signUp: async () => ({ data: { session: currentSession(), user: currentUser() }, error: null }),
  signOut: async () => ({ error: null }),
  updateUser: async (attrs: { data?: Row }) => {
    store.meta.user_metadata = { ...(store.meta.user_metadata || {}), ...(attrs?.data || {}) };
    const p = table("profiles").find((x) => x.user_id === LOCAL_USER_ID);
    if (p && attrs?.data?.full_name !== undefined) p.full_name = attrs.data.full_name;
    persist();
    const s = currentSession();
    authListeners.forEach((cb) => cb("USER_UPDATED", s));
    return { data: { user: s.user }, error: null };
  },
  resetPasswordForEmail: async () => ({ data: {}, error: null }),
};

// ---------- file storage (saved in the app's data folder) ----------
const memFiles = new Map<string, string>();
const storage = {
  from: (bucket: string) => ({
    upload: async (path: string, file: Blob) => {
      const key = `${bucket}/${path}`;
      try {
        if (bridge) await bridge.writeFile(key, await file.arrayBuffer());
        else memFiles.set(key, URL.createObjectURL(file));
        return { data: { path, fullPath: key }, error: null };
      } catch (e: any) {
        return { data: null, error: { message: e?.message || "Upload failed" } };
      }
    },
    remove: async (paths: string[]) => {
      for (const p of paths) {
        const key = `${bucket}/${p}`;
        if (bridge) await bridge.removeFile(key).catch(() => {});
        else memFiles.delete(key);
      }
      return { data: paths, error: null };
    },
    getPublicUrl: (path: string) => {
      const key = `${bucket}/${path}`;
      const url = bridge ? `idbfile://local/${key.split("/").map(encodeURIComponent).join("/")}` : memFiles.get(key) || "";
      return { data: { publicUrl: url } };
    },
    createSignedUrl: async (path: string) => ({ data: { signedUrl: storage.from(bucket).getPublicUrl(path).data.publicUrl }, error: null }),
  }),
};

// ---------- AI features (only part that goes online, with explicit consent) ----------
const CLOUD_URL = import.meta.env.VITE_SUPABASE_URL as string;
const CLOUD_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
const functions = {
  invoke: async (name: string, opts: { body?: any } = {}) => {
    if (name === "admin-users") return { data: null, error: { message: "User management is not used in the desktop version." } };
    const okToSend = window.confirm(
      "Data protection notice\n\nThis AI feature sends the selected document or patient details over the internet to an online AI service to be read. Nothing is stored online, but the data does leave this PC.\n\nContinue?",
    );
    if (!okToSend) return { data: null, error: { message: "Cancelled – nothing was sent." } };
    try {
      const res = await fetch(`${CLOUD_URL}/functions/v1/${name}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: CLOUD_KEY, Authorization: `Bearer ${CLOUD_KEY}` },
        body: JSON.stringify(opts.body ?? {}),
      });
      const text = await res.text();
      let data: any = text;
      try { data = JSON.parse(text); } catch { /* plain text */ }
      if (!res.ok) return { data: null, error: { message: `Edge function returned ${res.status}: ${typeof data === "string" ? data : JSON.stringify(data)}` } };
      return { data, error: null };
    } catch (e: any) {
      return { data: null, error: { message: "No internet connection – AI features need to be online." } };
    }
  },
};

const noopChannel = () => {
  const ch: any = { on: () => ch, subscribe: () => ch, unsubscribe: async () => "ok" };
  return ch;
};

export const supabase: any = {
  from: (t: string) => new Query(t),
  auth,
  storage,
  functions,
  rpc: async () => fail("Not available offline"),
  channel: noopChannel,
  removeChannel: async () => "ok",
};

export const __localStoreForTests = store;
