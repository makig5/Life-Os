import { authUrl } from "@life-os/google";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { secureCookies } from "@/lib/session";

// Sends the user to Google's consent screen.
export async function GET() {
  const state = crypto.randomUUID();
  (await cookies()).set("google_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    maxAge: 600,
    path: "/",
  });
  return NextResponse.redirect(authUrl(state));
}
