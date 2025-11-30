import { NextResponse } from "next/server";

// Endpoint dinonaktifkan; diset 410 untuk fallback sebelum fitur blocklist.
export function GET() {
  return NextResponse.json({ error: "email_blocklist disabled" }, { status: 410 });
}
export const POST = GET;
export const DELETE = GET;
