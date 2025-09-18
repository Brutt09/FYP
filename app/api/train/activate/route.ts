import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

const BACKEND_URL =
	process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
	try {
		const body = await req.json();
		const artifact_prefix: string | undefined = body?.artifact_prefix; // e.g., models/candidates/dqn_candidate_xxx
		const artifact_dir: string | undefined = body?.artifact_dir; // fallback for local dev

		// Preferred: activate via Storage signed URLs
		if (artifact_prefix) {
			const [bucket, ...rest] = artifact_prefix.split("/");
			const base = rest.join("/");
			const db = supabaseAdmin;

			async function signed(key: string): Promise<string> {
				const { data, error } = await db.storage
					.from(bucket)
					.createSignedUrl(`${base}/${key}`, 60 * 60);
				if (error || !data?.signedUrl)
					throw new Error(error?.message || "sign failed");
				return data.signedUrl;
			}

			const model_url = await signed("best_model.zip");
			const scaler_url = await signed("scaler.pkl");
			const features_url = await signed("dqn_features.json");

			const resp = await fetch(
				`${BACKEND_URL}/train/reload_from_urls`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						model_url,
						scaler_url,
						features_url,
					}),
				}
			);
			const data = await resp.json();
			if (!resp.ok) {
				return NextResponse.json(
					{ error: data?.detail || "Backend error" },
					{ status: resp.status }
				);
			}
			return NextResponse.json({ activated: true });
		}

		// Fallback: local filesystem path activation (dev only)
		if (artifact_dir) {
			const resp = await fetch(`${BACKEND_URL}/train/activate`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					artifact_dir,
					delete_candidate: true,
				}),
			});
			const data = await resp.json();
			if (!resp.ok) {
				return NextResponse.json(
					{ error: data?.detail || "Backend error" },
					{ status: resp.status }
				);
			}
			return NextResponse.json(data);
		}

		return NextResponse.json(
			{ error: "Missing artifact_prefix or artifact_dir" },
			{ status: 400 }
		);
	} catch (e: any) {
		return NextResponse.json(
			{ error: String(e?.message || e) },
			{ status: 500 }
		);
	}
}
