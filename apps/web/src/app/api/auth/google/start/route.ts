import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { buildGoogleAuthorizationUrl, getGoogleOAuthConfig, googleRedirectUri } from "@/services/auth/google-oauth";
import { getPublicAppUrl } from "@/services/email/email-config";

export async function GET(request: NextRequest) {
  if (!getGoogleOAuthConfig()) return NextResponse.redirect(`${getPublicAppUrl()}/login?google=unavailable`);
  const state = randomBytes(32).toString("base64url");
  const response = NextResponse.redirect(buildGoogleAuthorizationUrl({ state, redirectUri: googleRedirectUri(), scopes: ["openid", "email", "profile"] }));
  response.cookies.set("google_oauth_state", state, { httpOnly: true, secure: getPublicAppUrl().startsWith("https://"), sameSite: "lax", path: "/", maxAge: 600 });
  response.cookies.set("google_oauth_return_to", request.nextUrl.searchParams.get("next") === "/admin" ? "/admin" : "/dashboard", { httpOnly: true, secure: getPublicAppUrl().startsWith("https://"), sameSite: "lax", path: "/", maxAge: 600 });
  return response;
}
