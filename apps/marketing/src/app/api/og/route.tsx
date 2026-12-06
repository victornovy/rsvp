import { ImageResponse } from "next/og";
import { BRAND_COLORS, BRAND_MARK, BRAND_NAME } from "@rsvp/brand";

export const runtime = "edge";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = searchParams.get("title") ?? BRAND_NAME;
  const eyebrow = searchParams.get("eyebrow");

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          backgroundColor: "#3F1832",
          backgroundImage:
            "radial-gradient(circle at 15% 20%, rgba(226,85,31,0.35), transparent 45%), radial-gradient(circle at 85% 80%, rgba(108,47,88,0.65), transparent 50%)",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 28,
            color: "rgba(255,255,255,0.6)",
            fontStyle: "italic",
            alignItems: "center",
            gap: 14,
            marginBottom: 28,
          }}
        >
          <svg viewBox={BRAND_MARK.viewBox} width={44} height={44}>
            <rect
              x={BRAND_MARK.tile.x}
              y={BRAND_MARK.tile.y}
              width={BRAND_MARK.tile.size}
              height={BRAND_MARK.tile.size}
              rx={BRAND_MARK.tile.radius}
              fill="rgba(255,255,255,0.12)"
            />
            <path
              d={BRAND_MARK.check}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={BRAND_MARK.checkWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx={BRAND_MARK.dot.cx}
              cy={BRAND_MARK.dot.cy}
              r={BRAND_MARK.dot.r}
              fill={BRAND_COLORS.guava}
            />
          </svg>
          {BRAND_NAME}
        </div>
        {eyebrow && (
          <div
            style={{
              display: "flex",
              fontSize: 22,
              color: "#E2551F",
              textTransform: "uppercase",
              letterSpacing: 4,
              marginBottom: 16,
              fontWeight: 700,
            }}
          >
            {eyebrow}
          </div>
        )}
        <div
          style={{
            display: "flex",
            fontSize: 60,
            color: "white",
            fontWeight: 700,
            lineHeight: 1.2,
            maxWidth: 940,
          }}
        >
          {title}
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
