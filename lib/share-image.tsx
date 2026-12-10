import { ImageResponse } from "next/og";

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

// ImageResponse can't see the site's CSS variables; use the Arcana palette here.
export function shareImage(subtitle?: string) {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        height: "100%",
        backgroundColor: "#0d0d0f",
        color: "#f5ecd7",
      }}
    >
      <svg width="208" height="208" viewBox="0 0 208 208" fill="none">
        <circle cx="104" cy="104" r="95" stroke="#a78bfa" strokeWidth="2" />
        <circle cx="104" cy="104" r="72" stroke="#a78bfa" strokeOpacity="0.5" />
        <path
          d="M104 9v32m0 126v32M9 104h32m126 0h32M37 37l22 22m90 90 22 22m0-134-22 22m-90 90-22 22"
          stroke="#a78bfa"
          strokeWidth="2"
        />
        <path d="M104 56l10 38 38 10-38 10-10 38-10-38-38-10 38-10z" fill="#a78bfa" />
      </svg>
      <div style={{ fontSize: 106, letterSpacing: 14, marginTop: 16 }}>Phase</div>
      {subtitle && <div style={{ fontSize: 48, color: "#a78bfa" }}>{subtitle}</div>}
    </div>,
    SHARE_IMAGE_SIZE
  );
}
