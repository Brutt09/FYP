import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

const BACKEND_URL =
	process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(req: NextRequest) {
	try {
		const body = await req.json();
		const artifact_dir: string | undefined = body?.artifact_dir; // e.g., /app/backend/candidates/dqn_candidate_abc
		const job_id: string | undefined = body?.job_id;
		if (!artifact_dir || !job_id) {
			return NextResponse.json(
				{ error: "Missing artifact_dir or job_id" },
				{ status: 400 }
			);
		}

		const paths = {
			model: `${artifact_dir}/best_model.zip`,
			scaler: `${artifact_dir}/scaler.pkl`,
			features: `${artifact_dir}/dqn_features.json`,
			metrics: `${artifact_dir}/metrics.json`,
		};

		async function fetchFile(p: string): Promise<ArrayBuffer> {
			const url = `${BACKEND_URL}/train/artifact?path=${encodeURIComponent(
				p
			)}`;
			const resp = await fetch(url);
			if (!resp.ok)
				throw new Error(`fetch ${p} failed: ${resp.status}`);
			return await resp.arrayBuffer();
		}

		const [modelBuf, scalerBuf, featBuf, metricsBuf] =
			await Promise.all([
				fetchFile(paths.model),
				fetchFile(paths.scaler),
				fetchFile(paths.features),
				fetchFile(paths.metrics),
			]);

		const db = supabaseAdmin;
		const bucket = "models";
		// Best-effort bucket create
		try {
			await db.storage.createBucket(bucket, { public: false });
		} catch {}
		const prefix = `candidates/dqn_candidate_${job_id}`;

		async function put(
			key: string,
			data: ArrayBuffer,
			contentType: string
		) {
			const { error } = await db.storage
				.from(bucket)
				.upload(`${prefix}/${key}`, data, {
					contentType,
					upsert: true,
				});
			if (error) throw new Error(error.message);
		}

		await put("best_model.zip", modelBuf, "application/zip");
		await put("scaler.pkl", scalerBuf, "application/octet-stream");
		await put("dqn_features.json", featBuf, "application/json");
		await put("metrics.json", metricsBuf, "application/json");

		return NextResponse.json({
			artifact_prefix: `${bucket}/${prefix}`,
		});
	} catch (e: any) {
		return NextResponse.json(
			{ error: String(e?.message || e) },
			{ status: 500 }
		);
	}
}
