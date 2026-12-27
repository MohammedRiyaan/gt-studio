import { explainIfNotAdmin } from "@/lib/account";
import { mayUploadFrom } from "@/lib/storage";
import { refuse } from "@/lib/upload-requests";

/**
 * Says whether the storage accepts files from the address in the browser. A browser can't find that out itself: a
 * refused address looks like a broken connection. It asks after an upload that got no answer (uploads/requests.ts).
 */
export async function POST(request: Request) {
  const problem = await explainIfNotAdmin();
  if (problem) return refuse(problem);
  const site = request.headers.get("Origin");
  try {
    return Response.json({ isAllowed: !site || (await mayUploadFrom(site)) });
  } catch (error) {
    console.error("The storage can't be asked about this address:", error);
    return Response.json({ isAllowed: true }); // Unknown, so the upload simply tries again
  }
}
