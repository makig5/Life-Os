import { getDb } from "@life-os/db";
import { handleCallback } from "@life-os/google";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

// Google sends the user back here after they approve access.
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const expected = jar.get("google_oauth_state")?.value;
  jar.delete("google_oauth_state");
  const params = request.nextUrl.searchParams;
  const home = new URL("/connections", request.url);

  if (params.get("error")) {
    home.searchParams.set("google", "cancelled");
    return NextResponse.redirect(home);
  }
  const code = params.get("code");
  if (!code || !expected || params.get("state") !== expected) {
    home.searchParams.set("google", "failed");
    return NextResponse.redirect(home);
  }
  try {
    await handleCallback(getDb(), code);
    home.searchParams.set("google", "connected");
  } catch (err) {
    console.error("Google callback failed:", err);
    home.searchParams.set("google", "failed");
  }
  return NextResponse.redirect(home);
}
