/** Self-hosted servers run their own workflow worker. On Vercel and in `next dev` this does nothing. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.WORKFLOW_TARGET_WORLD) {
    const { getWorld } = await import("workflow/runtime");
    await (await getWorld()).start?.();
  }
}
