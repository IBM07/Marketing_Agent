import { ImageResponse } from "next/og";

export const alt = "HyperDrive AI: verified leads from the live web";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#04070d", color: "#eef2f6" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 32 }}>
          <div style={{ width: 32, height: 32, borderRadius: 4, background: "#3df2b0" }} />
          HyperDrive AI
        </div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 92, lineHeight: 1.02, letterSpacing: -3 }}>
          <span>Verified leads</span>
          <span style={{ color: "#3df2b0" }}>from the live web.</span>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: "#a9b2bf" }}>Self-hosted and open source</div>
      </div>
    ),
    size
  );
}
