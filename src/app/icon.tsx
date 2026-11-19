import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 8,
        background: "linear-gradient(145deg,#a78bfa,#6d40d6)",
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", gap: 2, transform: "skew(-13deg)" }}>
        {[7, 11, 16].map((height) => (
          <span key={height} style={{ height, width: 3, background: "#fff", borderRadius: 2 }} />
        ))}
      </div>
    </div>,
    size,
  );
}
