/** Next.js runs this once, when the website starts. */
export async function register() {
  // Vercel pauses the website between requests, and an open connection doesn't survive that.
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.VERCEL) return;
  // Node.js closes a connection to the database after 4 seconds without a question. Building a new one takes longer
  // than the question itself, so nearly every tap on a link would be slow. Now it stays open for a minute.
  const { Agent, setGlobalDispatcher } = await import("undici");
  setGlobalDispatcher(new Agent({ keepAliveTimeout: 60_000 }));
}
