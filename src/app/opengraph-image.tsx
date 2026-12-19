import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt =
  "AJVAS Chocolates — Chocolate Shop in Kerala & Online Sweet Gifting Store in India";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 80% 20%, #4b1410 0%, #240b07 45%, #120805 100%)",
          color: "#faf4f0",
          fontFamily: "Georgia, serif",
          position: "relative",
        }}
      >
        {/* Top Accent Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              fontSize: 22,
              letterSpacing: "0.22em",
              textTransform: "uppercase",
              color: "#fb0b88",
              fontFamily: "sans-serif",
              fontWeight: 700,
            }}
          >
            <span>AJVAS CHOCOLATES</span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: "999px",
              border: "1px solid rgba(253, 230, 138, 0.35)",
              background: "rgba(255, 255, 255, 0.05)",
              color: "#fde68a",
              fontSize: 20,
              fontFamily: "sans-serif",
              letterSpacing: "0.08em",
            }}
          >
            Kerala, India • Order Worldwide, Deliver Across India
          </div>
        </div>

        {/* Center Hero Copy */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "22px",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              fontSize: 68,
              lineHeight: 1.08,
              fontWeight: 700,
              color: "#faf4f0",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <span>Handcrafted Chocolates &amp;</span>
            <span style={{ color: "#fde68a" }}>Luxury Sweet Gifting</span>
          </div>
          <div
            style={{
              fontSize: 28,
              lineHeight: 1.4,
              color: "#d0c4b8",
              fontFamily: "sans-serif",
              fontWeight: 400,
            }}
          >
            Kerala&apos;s Online Chocolate Shop &amp; Gift Hampers — Order from
            Anywhere in the World for Birthdays, Weddings, Eid, Onam &amp;
            Celebrations Across Kerala &amp; India.
          </div>
        </div>

        {/* Footer Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(250, 244, 240, 0.14)",
            paddingTop: "24px",
            fontFamily: "sans-serif",
          }}
        >
          <div
            style={{
              fontSize: 24,
              color: "#faf4f0",
              fontWeight: 600,
              letterSpacing: "0.04em",
            }}
          >
            www.ajvaschocolates.in
          </div>
          <div
            style={{
              display: "flex",
              padding: "10px 26px",
              borderRadius: "999px",
              background: "#fb0b88",
              color: "#ffffff",
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
            }}
          >
            Shop Gift Hampers
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
