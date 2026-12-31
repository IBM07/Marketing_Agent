/** Appends the opt-out footer. Each recipient gets their own link, so call this once per email. */
export function withUnsubscribeLink(html: string, recipient: string, workspaceId: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const url = `${base}/unsubscribe?email=${encodeURIComponent(recipient)}&amp;workspaceId=${encodeURIComponent(workspaceId)}`;
  return `${html}<p style="margin-top:32px;font-size:12px;color:#6b7280">Don't want these emails? <a href="${url}">Unsubscribe</a></p>`;
}
