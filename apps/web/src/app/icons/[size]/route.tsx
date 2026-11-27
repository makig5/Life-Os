import { ImageResponse } from "next/og";

const SIZES = new Set([180, 192, 512]);

/** App icon: a white "L" on indigo. /icons/192, /icons/512, /icons/180 (iPhone). */
export async function GET(_: Request, { params }: RouteContext<"/icons/[size]">) {
  const size = Number((await params).size);
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4f46e5",
          color: "#ffffff",
          fontSize: size * 0.55,
          fontWeight: 700,
          fontFamily: "sans-serif",
        }}
      >
        L
      </div>
    ),
    { width: size, height: size },
  );
}
