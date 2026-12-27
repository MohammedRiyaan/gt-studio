// Sets the rules of the storage bucket. Run it once for each bucket: npm run setup:storage
// For the live site, add its address: npm run setup:storage -- https://example.com
// It asks for a temporary key and never saves it. The steps are in docs/storage.md.
import { createHash } from "node:crypto";
import { networkInterfaces } from "node:os";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { AwsClient } from "aws4fetch";

const { S3_ENDPOINT, S3_REGION, S3_BUCKET } = process.env;
if (!S3_ENDPOINT || !S3_REGION || !S3_BUCKET) {
  console.error("First fill in S3_ENDPOINT, S3_REGION and S3_BUCKET in frontend/.env.local.");
  process.exit(1);
}
const endpoint = S3_ENDPOINT.includes("://") ? S3_ENDPOINT : `https://${S3_ENDPOINT}`;

// The website addresses that may upload. Without an address: this laptop, also when opened from a phone on the same Wi-Fi.
// The Wi-Fi gives the laptop another last number from time to time (192.168.0.7, then 192.168.0.6), so all of them are
// on the list. That is safe: nobody can upload without a link, and only the logged-in admin gets links.
const wifi = Object.values(networkInterfaces())
  .flat()
  .filter(({ family, internal }) => family === "IPv4" && !internal)
  .flatMap(({ address }) => {
    const network = address.slice(0, address.lastIndexOf(".") + 1);
    return Array.from({ length: 254 }, (_, i) => `${network}${i + 1}`);
  });
const sites = process.argv.slice(2);
if (sites.length === 0) sites.push(...["localhost", ...wifi].map((name) => `http://${name}:3000`));

// One rule may only have about 1,000 letters, so the addresses are split into groups.
const groups = [];
for (let i = 0; i < sites.length; i += 20) groups.push(sites.slice(i, i + 20));
const corsRule = (group) => `<CORSRule>
  ${group.map((site) => `<AllowedOrigin>${new URL(site).origin}</AllowedOrigin>`).join("")}
  <AllowedMethod>PUT</AllowedMethod>
  <AllowedHeader>content-type</AllowedHeader>
  <MaxAgeSeconds>3600</MaxAgeSeconds>
</CORSRule>`;
const cors = `<CORSConfiguration>${groups.map(corsRule).join("")}</CORSConfiguration>`;

// Backblaze hides a file after 30 days and deletes it 1 day later. It needs the second rule together with the first.
// The last one removes the parts of uploads that were never finished. Finished videos are not in uploads/, so they stay.
// The small files of check-storage.mjs are deleted after only 1 day, which shows that the rules really work.
const rule = (id, action, folder = "uploads/") =>
  `<Rule><ID>${id}</ID><Filter><Prefix>${folder}</Prefix></Filter><Status>Enabled</Status>${action}</Rule>`;
const lifecycle = `<LifecycleConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  ${rule("hide-after-30-days", "<Expiration><Days>30</Days></Expiration>")}
  ${rule("clean-up-markers", "<Expiration><ExpiredObjectDeleteMarker>true</ExpiredObjectDeleteMarker></Expiration>")}
  ${rule("hide-checks-after-1-day", "<Expiration><Days>1</Days></Expiration>", "uploads/check/")}
  ${rule("clean-up-check-markers", "<Expiration><ExpiredObjectDeleteMarker>true</ExpiredObjectDeleteMarker></Expiration>", "uploads/check/")}
  ${rule("delete-hidden-checks", "<NoncurrentVersionExpiration><NoncurrentDays>1</NoncurrentDays></NoncurrentVersionExpiration>", "uploads/check/")}
  ${rule("delete-hidden-files", "<NoncurrentVersionExpiration><NoncurrentDays>1</NoncurrentDays></NoncurrentVersionExpiration>")}
  ${rule("cancel-unfinished", "<AbortIncompleteMultipartUpload><DaysAfterInitiation>1</DaysAfterInitiation></AbortIncompleteMultipartUpload>")}
</LifecycleConfiguration>`;

console.log(`Bucket: ${S3_BUCKET}\nPaste the temporary setup key. It stays invisible.`);
const storage = new AwsClient({
  accessKeyId: await askHidden("keyID: "),
  secretAccessKey: await askHidden("applicationKey: "),
  service: "s3",
  region: S3_REGION,
  retries: 2,
});
await save("cors", cors);
await save("lifecycle", lifecycle);
console.log(`\nDone.
- These addresses may upload: ${sites.length > 9 ? `${sites[0]} and every address in this Wi-Fi` : sites.join(", ")}
- Everything in uploads/ is deleted after 30 days (it can take a day longer).
Now delete the temporary key on backblaze.com.`);

async function save(name, xml) {
  const answer = await storage.fetch(`${endpoint}/${S3_BUCKET}?${name}`, {
    method: "PUT",
    body: xml,
    headers: { "Content-MD5": createHash("md5").update(xml).digest("base64") },
  });
  if (answer.ok) return;
  console.error(
    `\nThe storage refused the "${name}" rules (${answer.status}):\n${await answer.text()}`,
  );
  process.exit(1);
}

async function askHidden(question) {
  process.stdout.write(question);
  const nowhere = new Writable({ write: (chunk, encoding, done) => done() });
  const reader = createInterface({ input: process.stdin, output: nowhere, terminal: true });
  const answer = await reader.question("");
  reader.close();
  process.stdout.write("\n");
  return answer.trim();
}
