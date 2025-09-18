import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
	try {
		const body = await req.json();
		const bucket: string | undefined = body?.bucket;
		const key: string | undefined = body?.key;
		if (!bucket || !key) {
			return NextResponse.json(
				{ error: "Missing bucket/key" },
				{ status: 400 }
			);
		}
		const { error } = await supabaseAdmin.storage
			.from(bucket)
			.remove([key]);
		if (error)
			return NextResponse.json(
				{ error: error.message },
				{ status: 400 }
			);
		return NextResponse.json({ deleted: true });
	} catch (e: any) {
		return NextResponse.json(
			{ error: String(e?.message || e) },
			{ status: 500 }
		);
	}
}
