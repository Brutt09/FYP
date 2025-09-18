import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL =
	process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function GET(req: NextRequest) {
	try {
		const { searchParams } = new URL(req.url);
		const job_id = searchParams.get("job_id");
		if (!job_id) {
			return NextResponse.json(
				{ error: "Missing job_id" },
				{ status: 400 }
			);
		}
		const resp = await fetch(`${BACKEND_URL}/train/status/${job_id}`);
		const data = await resp.json();
		if (!resp.ok) {
			return NextResponse.json(
				{ error: data?.detail || "Backend error" },
				{ status: resp.status }
			);
		}
		return NextResponse.json(data);
	} catch (e: any) {
		return NextResponse.json(
			{ error: String(e?.message || e) },
			{ status: 500 }
		);
	}
}
