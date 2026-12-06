import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  signSessionToken,
  verifyAdminCredentials,
} from "@/lib/admin-auth";

export async function POST(request: NextRequest) {
  let body: { email?: string; password?: string; remember?: boolean } = {};
  try {
    body = (await request.json()) as {
      email?: string;
      password?: string;
      remember?: boolean;
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";

  if (!email || !password) {
    return NextResponse.json(
      { error: "Please enter both email and password." },
      { status: 400 }
    );
  }

  if (!verifyAdminCredentials(email, password)) {
    return NextResponse.json(
      { error: "Invalid administrator email or password." },
      { status: 401 }
    );
  }

  const maxAgeSeconds = body.remember ? 60 * 60 * 24 * 7 : 60 * 60 * 12;
  const token = signSessionToken({
    email,
    name: "Concierge Admin",
    role: "admin",
    exp: Date.now() + maxAgeSeconds * 1000,
  });

  const response = NextResponse.json({
    ok: true,
    user: { email, name: "Concierge Admin", role: "admin" },
  });

  const forwardedProto = (request.headers.get("x-forwarded-proto") ?? "").toLowerCase();
  const isHttps =
    request.nextUrl.protocol === "https:" || forwardedProto.includes("https");

  response.cookies.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: isHttps,
    maxAge: maxAgeSeconds,
  });

  return response;
}
