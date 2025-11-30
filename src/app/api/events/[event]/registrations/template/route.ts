import { NextResponse } from "next/server";

type RouteParams = Promise<{ event: string }>;

// Simple CSV template for event registrations
export async function GET(_req: Request, { params }: { params: RouteParams }) {
  const { event } = await params;
  const filename = `event-${event}-registrations-template.csv`;
  const csv =
    "Nama,Email,No HP,UMKM,NIK\n" +
    "Contoh Nama,contoh@email.com,6281234567890,UMKM Contoh,1234567890123456\n";

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
