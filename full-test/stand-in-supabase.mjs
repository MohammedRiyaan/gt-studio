// Takes the place of Supabase in the full test: the login, the database and the live status, all in this computer's
// memory. It understands the questions that our website and render worker ask, and nothing more.
//
// It does NOT check who may read or change what. The real access rules have their own tests: database/tests/.
import crypto from "node:crypto";
import http from "node:http";
import { WebSocketServer } from "ws";

export const ADMIN = { email: "admin@test.local", password: "only-for-this-test" };
export const DEMO = { email: "demo@test.local", password: "only-for-looking" };
export const SECRET_KEY = "sb_secret_only_for_this_test";
/** The two people who can log in */
const USERS = [
  { ...ADMIN, role: "admin", id: crypto.randomUUID() },
  { ...DEMO, role: "demo", id: crypto.randomUUID() },
];

/** Which column connects two tables */
const LINKS = {
  "videos events": ["event_id", "id"],
  "events videos": ["id", "event_id"],
  "events media": ["id", "event_id"],
  "videos jobs": ["id", "video_id"],
  "jobs videos": ["video_id", "id"],
  "videos video_media": ["id", "video_id"],
  "video_media media": ["media_id", "id"],
};
/** On these ways there is one row, not a list */
const TO_ONE = ["videos events", "jobs videos", "video_media media"];

export function startSupabase(port) {
  const now = () => new Date().toISOString();
  const tables = {
    accounts: USERS.map(({ id, role }) => ({ user_id: id, role })),
    worker_status: [{ id: 1, last_seen_at: null }],
    ...{ events: [], videos: [], media: [], video_media: [], jobs: [], downloads: [] },
  };
  /** What the real database fills in by itself */
  const DEFAULTS = {
    video_media: () => ({ is_removed: false, trim_start: null, trim_end: null, is_muted: false }),
    jobs: () => ({ status: "queued", attempts: 0, approved_at: null, result_key: null, summary: null }),
  };

  // ---------- The login ----------
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
  const encode = (data) => Buffer.from(JSON.stringify(data)).toString("base64url");
  function session({ id, email }) {
    const user = { id, email, aud: "authenticated" };
    const expires_at = Math.floor(Date.now() / 1000) + 3600;
    const claims = { sub: id, email, role: "authenticated", aud: user.aud, exp: expires_at };
    const text = `${encode({ alg: "ES256", typ: "JWT", kid: "test" })}.${encode(claims)}`;
    const signature = crypto.sign("sha256", Buffer.from(text), { key: privateKey, dsaEncoding: "ieee-p1363" });
    const access_token = `${text}.${signature.toString("base64url")}`;
    return { access_token, refresh_token: id, token_type: "bearer", expires_in: 3600, expires_at, user };
  }

  /** The id of the person who sends a request */
  const readLogin = (words) => JSON.parse(Buffer.from(words.split(".")[1], "base64url")).sub;

  // ---------- The database ----------
  /** 'id, photos:media!inner(count)' becomes a list of { as, name, inner, columns } */
  function readColumns(text) {
    const parts = [];
    let depth = 0;
    let part = "";
    for (const letter of text.replace(/\s/g, "") + ",") {
      if (letter === "," && depth === 0) {
        parts.push(part);
        part = "";
        continue;
      }
      if (letter === "(") depth++;
      if (letter === ")") depth--;
      part += letter;
    }
    return parts.map((one) => {
      const [, as, name, inner, columns] = /^(?:(\w+):)?([\w>-]+)(!inner)?(?:\((.*)\))?$/.exec(one);
      return { as: as ?? name, name, inner: Boolean(inner), columns: columns && readColumns(columns) };
    });
  }

  /** "eq.5" and the like */
  function fits(value, condition) {
    const [, word, wanted] = /^(\w+)\.([\s\S]*)$/.exec(condition);
    if (word === "eq" || word === "is") return String(value) === wanted;
    if (word === "not") return !fits(value, wanted);
    if (word === "neq") return String(value) !== wanted;
    if (word === "like") return String(value).startsWith(wanted.replace(/%$/, "")); // only "begins with"
    if (word === "gt") return Date.parse(value) > Date.parse(wanted);
    if (word === "gte") return Date.parse(value) >= Date.parse(wanted);
    if (word === "lt") return Date.parse(value) < Date.parse(wanted);
    if (word === "in") return wanted.slice(1, -1).replaceAll('"', "").split(",").includes(String(value));
    throw new Error(`The stand-in for Supabase doesn't know the condition "${condition}".`);
  }

  /** The conditions for the table itself. One like "photos.kind" belongs to the part "photos" (see "show"). */
  const conditionsFor = (query) =>
    [...query].filter(
      ([name]) => !name.includes(".") && !["select", "order", "limit", "on_conflict", "columns"].includes(name),
    );

  const find = (rows, conditions) =>
    rows.filter((row) => conditions.every(([name, condition]) => fits(row[name], condition)));

  /** A value, also from inside a summary: "summary->files->0->>reason" */
  const readValue = (row, name) => name.split(/->>?/).reduce((value, step) => value?.[step], row) ?? null;

  /** The wanted columns of one row, with the rows of other tables inside. Undefined if an "inner" part is missing. */
  function show(table, row, columns, query) {
    const result = {};
    for (const { as, name, inner, columns: inside } of columns) {
      if (!inside) {
        if (name === "*") Object.assign(result, row);
        else result[as] = readValue(row, name);
        continue;
      }
      const way = `${table} ${name}`;
      const [here, there] = LINKS[way];
      const linked = tables[name].filter((one) => one[there] === row[here]);
      // "videos.jobs.status" is about the "status" of "videos.jobs"
      const inside_query = new URLSearchParams(
        [...query].filter(([key]) => key.startsWith(`${as}.`)).map(([key, value]) => [key.slice(as.length + 1), value]),
      );
      const found = find(linked, conditionsFor(inside_query));
      if (inner && found.length === 0) return;
      const shown = found
        .map((one) => show(name, one, inside, inside_query))
        .filter(Boolean)
        .slice(0, Number(inside_query.get("limit") ?? found.length));
      if (inside[0].name === "count") result[as] = [{ count: found.length }];
      else result[as] = TO_ONE.includes(way) ? (shown[0] ?? null) : shown;
    }
    return result;
  }

  function select(table, rows, query) {
    const columns = readColumns(query.get("select") ?? "*");
    const sorting = (query.get("order") ?? "").split(",").filter(Boolean).reverse();
    let sorted = [...rows];
    for (const one of sorting) {
      const [name, direction] = one.split(".");
      sorted.sort((a, b) => String(a[name]).localeCompare(String(b[name])));
      if (direction === "desc") sorted.reverse();
    }
    sorted = sorted.map((row) => show(table, row, columns, query)).filter(Boolean);
    return sorted.slice(0, Number(query.get("limit") ?? sorted.length));
  }

  /** The database replaces the word "now" by the time. */
  const fillIn = (changes) =>
    Object.fromEntries(Object.entries(changes).map(([name, value]) => [name, value === "now" ? now() : value]));

  function change(method, table, query, body, prefer) {
    if (method === "POST") {
      const key = query.get("on_conflict")?.split(",");
      return [body].flat().map((values) => {
        const old = key && tables[table].find((row) => key.every((name) => row[name] === values[name]));
        if (old) return prefer.includes("merge-duplicates") ? Object.assign(old, values) : old;
        const row = { id: crypto.randomUUID(), created_at: now(), ...DEFAULTS[table]?.(), ...values };
        tables[table].push(row);
        return row;
      });
    }
    const rows = find(tables[table], conditionsFor(query));
    if (method === "PATCH") rows.forEach((row) => Object.assign(row, fillIn(body)));
    if (method === "DELETE") {
      tables[table] = tables[table].filter((row) => !rows.includes(row));
      // What belongs to it goes too ("on delete cascade" in database/migrations/).
      const gone = (id) => rows.some((row) => row.id === id);
      if (table === "videos") tables.jobs = tables.jobs.filter((row) => !gone(row.video_id));
      tables.video_media = tables.video_media.filter((row) => !gone(row.video_id) && !gone(row.media_id));
    }
    return rows;
  }

  // ---------- The live status (Supabase Realtime) ----------
  const listeners = new Set();
  const sockets = new WebSocketServer({ noServer: true });
  sockets.on("connection", (socket) => {
    socket.on("message", (text) => {
      const [joined, number, topic, event, content] = JSON.parse(text);
      const say = (name, data, to = null) => socket.send(JSON.stringify([joined, to, topic, name, data]));
      if (event !== "phx_join") return say("phx_reply", { status: "ok", response: {} }, number);
      const wanted = content.config.postgres_changes.map((one, index) => ({ id: index + 1, ...one }));
      const listener = { topic, filter: wanted[0].filter, say };
      listeners.add(listener);
      socket.on("close", () => listeners.delete(listener));
      say("phx_reply", { status: "ok", response: { postgres_changes: wanted } }, number);
      say("system", { status: "ok", extension: "postgres_changes", message: "Subscribed to PostgreSQL" });
    });
  });
  function tellListeners({ id, video_id, status }) {
    const data = { type: "UPDATE", schema: "public", table: "jobs", commit_timestamp: now(), errors: null };
    const columns = [{ name: "status", type: "text" }];
    for (const { filter, say } of listeners) {
      if (filter !== `video_id=eq.${video_id}`) continue;
      say("postgres_changes", { ids: [1], data: { ...data, columns, record: { status }, old_record: { id } } });
    }
  }

  // ---------- The answers ----------
  async function answer(request) {
    const { pathname, searchParams: query } = new URL(request.url, "http://localhost");
    const chunks = await request.toArray();
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined;
    const { method, headers } = request;

    if (pathname.endsWith("/jwks.json")) {
      return [200, { keys: [{ ...publicKey.export({ format: "jwk" }), kid: "test", alg: "ES256", use: "sig" }] }];
    }
    if (pathname === "/auth/v1/token") {
      const user = USERS.find(
        ({ id, email, password }) => body.refresh_token === id || (body.email === email && body.password === password),
      );
      return user ? [200, session(user)] : [400, { error_code: "invalid_credentials", msg: "Wrong email or password" }];
    }
    if (pathname === "/auth/v1/logout") return [204];

    if (pathname === "/rest/v1/rpc/count_made_videos") return [200, [{ reels: 0, youtube_videos: 0 }]];
    // Everything else needs the admin's login, or the render worker's key.
    const isKnown = headers.apikey === SECRET_KEY || headers.authorization?.split(".").length === 3;
    const table = pathname.replace("/rest/v1/", "");
    if (!isKnown || !tables[table]) return [401, { code: "42501", message: "permission denied" }];

    const prefer = headers.prefer ?? "";
    let rows;
    if (method === "GET" || method === "HEAD") rows = find(tables[table], conditionsFor(query));
    else rows = change(method, table, query, body, prefer);
    // People can only read their own account.
    if (table === "accounts") rows = rows.filter(({ user_id }) => user_id === readLogin(headers.authorization));
    if (table === "jobs" && method !== "GET") rows.forEach(tellListeners);
    if (method !== "GET" && method !== "HEAD" && !prefer.includes("return=representation")) return [204];

    const shown = select(table, rows, query);
    if (!headers.accept?.includes("pgrst.object")) return [200, shown, { "Content-Range": `*/${shown.length}` }];
    if (shown.length === 1) return [200, shown[0]];
    return [406, { code: "PGRST116", details: `The result contains ${shown.length} rows`, message: "Not one row" }];
  }

  const server = http.createServer(async (request, response) => {
    let [status, data, headers] = [500, { message: "The stand-in for Supabase has a mistake." }];
    try {
      [status, data, headers] = await answer(request);
    } catch (error) {
      console.error(`Stand-in for Supabase, ${request.method} ${request.url}:`, error);
    }
    response.writeHead(status, { "Content-Type": "application/json", ...headers });
    response.end(data === undefined || request.method === "HEAD" ? undefined : JSON.stringify(data));
  });
  server.on("upgrade", (request, socket, head) =>
    sockets.handleUpgrade(request, socket, head, (one) => sockets.emit("connection", one)),
  );
  return new Promise((ready, failed) =>
    server.once("error", failed).listen(port, "localhost", () => ready({ tables, server })),
  );
}
