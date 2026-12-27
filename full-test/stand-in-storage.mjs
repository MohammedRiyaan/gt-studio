// Takes the place of Backblaze B2 in the full test. It keeps the files in this computer's memory. Like the real one, it
// refuses everything without a signature, but it doesn't check whether the signature is right.
import crypto from "node:crypto";
import http from "node:http";

export const BUCKET = "test-bucket";

export function startStorage(port, website) {
  const files = new Map(); // the place of a file, and its content and type
  const uploads = new Map(); // files that are sent in parts
  const limit = { isReached: false }; // the free downloads of the day. The test can use them up.

  const allowed = { site: website }; // the only address that may upload. The test can change it.

  const busy = { times: 0 }; // how many of the next parts of clips are refused, so they must be sent again

  const cors = () => ({ "Access-Control-Allow-Origin": allowed.site, "Access-Control-Allow-Headers": "content-type" });
  const etag = (content) => `"${crypto.createHash("md5").update(content).digest("hex")}"`;

  async function answer(request) {
    const { pathname, searchParams: query } = new URL(request.url, "http://localhost");
    const { method, headers } = request;
    const content = Buffer.concat(await request.toArray());
    if (method === "OPTIONS") return [200, "", { "Access-Control-Allow-Methods": "PUT" }];
    if (!query.has("X-Amz-Signature") && !headers.authorization) return [403, "<Error>No signature</Error>"];

    const key = decodeURIComponent(pathname).replace(`/${BUCKET}`, "").replace(/^\//, "");
    const type = headers["content-type"];
    if (!key) return listOrDelete(method, query, content);

    // ---------- Large files come in parts ----------
    if (query.has("uploads")) {
      const id = crypto.randomUUID();
      uploads.set(id, { type, parts: new Map() });
      return [200, `<Result><UploadId>${id}</UploadId></Result>`];
    }
    if (query.has("uploadId")) {
      if (method === "PUT" && query.has("partNumber") && busy.times) {
        busy.times--;
        return [503, "<Error><Code>ServiceUnavailable</Code></Error>"];
      }
      const id = query.get("uploadId");
      const upload = uploads.get(id);
      if (!upload) return [404, "<Error>No such upload</Error>"];
      if (method === "PUT") {
        upload.parts.set(Number(query.get("partNumber")), content);
        return [200, "", { ETag: etag(content) }];
      }
      const parts = [...upload.parts].sort(([a], [b]) => a - b);
      if (method === "GET") {
        const list = parts.map(
          ([number, part]) =>
            `<Part><PartNumber>${number}</PartNumber><ETag>${etag(part)}</ETag><Size>${part.length}</Size></Part>`,
        );
        return [200, `<ListPartsResult>${list.join("")}</ListPartsResult>`];
      }
      uploads.delete(id);
      if (method === "DELETE") return [204];
      files.set(key, { type: upload.type, content: Buffer.concat(parts.map(([, part]) => part)) });
      return [200, `<CompleteMultipartUploadResult><Key>${key}</Key></CompleteMultipartUploadResult>`];
    }

    // ---------- One file ----------
    if (method === "PUT") {
      files.set(key, { type, content });
      return [200, "", { ETag: etag(content) }];
    }
    if (limit.isReached)
      return [403, "<Error><Message>Cannot download file, download bandwidth cap exceeded.</Message></Error>"];
    const file = files.get(key);
    if (!file) return [404, "<Error>No such file</Error>"];
    const more = { "Content-Type": file.type, "Accept-Ranges": "bytes", ETag: etag(file.content) };
    if (query.has("response-content-disposition")) {
      more["Content-Disposition"] = query.get("response-content-disposition"); // "save this file"
    }
    const range = /bytes=(\d+)-(\d*)/.exec(headers.range);
    if (!range) return [200, file.content, more];
    const from = Number(range[1]);
    const part = file.content.subarray(from, range[2] ? Number(range[2]) + 1 : undefined);
    more["Content-Range"] = `bytes ${from}-${from + part.length - 1}/${file.content.length}`;
    return [206, part, more];
  }

  /** Requests for the whole bucket */
  function listOrDelete(method, query, content) {
    if (method === "POST") {
      for (const [, key] of content.toString().matchAll(/<Key>(.*?)<\/Key>/g)) files.delete(key);
      return [200, "<DeleteResult></DeleteResult>"];
    }
    const found = [...files].filter(([key]) => key.startsWith(query.get("prefix") ?? ""));
    const list = found.map(
      ([key, file]) =>
        `<Version><Key>${key}</Key><VersionId>1</VersionId><Size>${file.content.length}</Size></Version>`,
    );
    const name = query.has("versions") ? "ListVersionsResult" : "ListBucketResult";
    return [200, `<${name}><IsTruncated>false</IsTruncated>${list.join("")}</${name}>`];
  }

  const server = http.createServer(async (request, response) => {
    let [status, data, headers] = [500];
    try {
      // With this single byte the website asks if the limit is reached. The test can make it wait for the answer.
      if (request.headers.range === "bytes=0-0") await limit.wait;
      [status, data, headers] = await answer(request);
    } catch (error) {
      console.error(`Stand-in for the storage, ${request.method} ${request.url}:`, error);
    }
    const length = data ? { "Content-Length": Buffer.byteLength(data) } : {};
    response.writeHead(status, { ...cors(), ...length, "Last-Modified": new Date().toUTCString(), ...headers });
    response.end(request.method === "HEAD" ? undefined : data);
  });
  return new Promise((ready, failed) =>
    server.once("error", failed).listen(port, "localhost", () => ready({ files, limit, allowed, busy, server })),
  );
}
