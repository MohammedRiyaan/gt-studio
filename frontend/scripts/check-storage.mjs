// Checks that the storage works and is private, with the values in frontend/.env.local. Run: npm run check:storage
// It uses the website's own code (src/lib/storage.ts), one tiny text file and one of 5 MB. They are deleted after 30 days.
import { AwsV4Signer } from "aws4fetch";
import {
  deleteParts,
  downloadLink,
  joinParts,
  partLink,
  readStart,
  startParts,
  uploadLink,
  viewLink,
} from "../src/lib/storage.ts";

const key = `uploads/check/${Date.now()}.txt`;
const content = "Only a test";
const put = (link, body, site = "http://localhost:3000") =>
  fetch(link, { method: "PUT", body, headers: { "Content-Type": "text/plain", Origin: site } });
const mayUpload = async (site) => {
  const headers = {
    Origin: site,
    "Access-Control-Request-Method": "PUT",
    "Access-Control-Request-Headers": "content-type",
  };
  const answer = await fetch(link, { method: "OPTIONS", headers });
  return answer.ok && [site, "*"].includes(answer.headers.get("Access-Control-Allow-Origin"));
};

const link = await uploadLink(key, "text/plain", content.length);
const uploaded = await put(link, content);
if (!uploaded.ok) {
  console.error(`The upload failed (${uploaded.status}):\n${await uploaded.text()}`);
  process.exit(1);
}
report("A file can be uploaded with a link", true);
report(
  "A larger file is refused with the same link",
  !(await put(link, `${content}, but longer`)).ok,
);
report("The website on this laptop may upload", await mayUpload("http://localhost:3000"));
report("Other websites may not", !(await mayUpload("https://example.com")));

const stored = await readStart(key, 4);
report(
  "The server finds the file and its size",
  stored?.size === content.length && stored.start.length === 4,
);
report(
  "The server notices a file that isn't there",
  (await readStart(`${key}.missing`, 4)) === undefined,
);

// A clip is uploaded in parts. The second part is sent first, because they can arrive in any order.
const large = `${key}.parts`;
const parts = ["a".repeat(5 * 1024 * 1024), "The end"];
const size = parts[0].length + parts[1].length;
const uploadId = await startParts(large, "text/plain");
const sendPart = async (number) => {
  const body = parts[number - 1];
  return fetch(await partLink(large, uploadId, number, body.length), { method: "PUT", body });
};
await sendPart(2);
report("A file with a missing part is refused", !(await joinParts(large, uploadId, size)));
await sendPart(1);
await joinParts(large, uploadId, size);
const joined = await readStart(large, 4);
const end = await fetch(await viewLink(large), { headers: { Range: "bytes=-7" } });
report("Parts become one file", joined?.size === size && (await end.text()) === parts[1]);

const cancelled = await startParts(`${key}.cancelled`, "text/plain");
await deleteParts(`${key}.cancelled`, cancelled);
report(
  "A cancelled upload is gone",
  !(await joinParts(`${key}.cancelled`, cancelled, 1)) &&
    (await readStart(`${key}.cancelled`, 4)) === undefined,
);

const view = await viewLink(key);
report("A private link shows the file", (await (await fetch(view)).text()) === content);
const saved = await fetch(await downloadLink(key, "Émilie's day - Reel - 20 Dec 2026.txt"));
const saveAs = saved.headers.get("Content-Disposition") ?? "";
report(
  "A download link saves the file under its own name",
  (await saved.text()) === content &&
    saveAs.startsWith('attachment; filename="_milie\'s day - Reel - 20 Dec 2026.txt"') &&
    saveAs.endsWith("%C3%89milie%27s%20day%20-%20Reel%20-%2020%20Dec%202026.txt"),
);
report("Without the signature it is refused", !(await fetch(view.split("?")[0])).ok);

const shortLink = new URL(view.split("?")[0]);
shortLink.searchParams.set("X-Amz-Expires", "3");
const { url } = await new AwsV4Signer({
  url: shortLink.href,
  service: "s3",
  region: process.env.S3_REGION,
  accessKeyId: process.env.S3_ACCESS_KEY_ID,
  secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  signQuery: true,
}).sign();
const before = await fetch(url);
await new Promise((resolve) => setTimeout(resolve, 5000));
report("A link for 3 seconds stops working after 5", before.ok && !(await fetch(url)).ok);

function report(what, isFine) {
  console.log(`${isFine ? "OK    " : "WRONG "} ${what}`);
  if (!isFine) process.exitCode = 1;
}
