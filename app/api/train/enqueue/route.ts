import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";
import fs from "fs";
import path from "path";

const BACKEND_URL =
	process.env.BACKEND_URL || "http://127.0.0.1:8000";

type OneHotRow = Record<string, any> & { Fraud_Label: number };

function loadFeatureOrder(): string[] {
	// Prefer backend/best_run/dqn_features.json (exact order)
	const candidates = [
		path.join(
			process.cwd(),
			"backend",
			"best_run",
			"dqn_features.json"
		),
	];
	for (const p of candidates) {
		if (fs.existsSync(p)) {
			const arr = JSON.parse(fs.readFileSync(p, "utf-8"));
			if (
				Array.isArray(arr) &&
				arr.every((x) => typeof x === "string")
			) {
				return arr as string[];
			}
		}
	}
	// Fallback to a sane default (must match training expectations)
	return [
		"Transaction_Amount",
		"Account_Balance",
		"IP_Address_Flag",
		"Previous_Fraudulent_Activity",
		"Daily_Transaction_Count",
		"Avg_Transaction_Amount_7d",
		"Failed_Transaction_Count_7d",
		"Card_Age",
		"Transaction_Distance",
		"Risk_Score",
		"Is_Weekend",
		"Transaction_Type_ATM Withdrawal",
		"Transaction_Type_Bank Transfer",
		"Transaction_Type_Online",
		"Transaction_Type_POS",
		"Device_Type_Laptop",
		"Device_Type_Mobile",
		"Device_Type_Tablet",
		"Location_London",
		"Location_Mumbai",
		"Location_New York",
		"Location_Sydney",
		"Location_Tokyo",
		"Merchant_Category_Clothing",
		"Merchant_Category_Electronics",
		"Merchant_Category_Groceries",
		"Merchant_Category_Restaurants",
		"Merchant_Category_Travel",
		"Authentication_Method_Biometric",
		"Authentication_Method_OTP",
		"Authentication_Method_PIN",
		"Authentication_Method_Password",
	];
}

function rowToFeatures(order: string[], r: OneHotRow): number[] {
	return order.map((k) => Number(r?.[k] ?? 0));
}

async function fetchAllRowsOneHot(): Promise<OneHotRow[]> {
	const db = supabaseAdmin;
	const rows: OneHotRow[] = [];
	const pageSize = 1000; // adhere to Supabase per-request cap
	let from = 0;
	while (true) {
		const { data, error } = await db
			.from("fraud_training_union_onehot")
			.select("*", { count: "exact" })
			.range(from, from + pageSize - 1);
		if (error) throw new Error(error.message);
		const batch = (data || []) as any[];
		rows.push(...(batch as OneHotRow[]));
		from += batch.length || pageSize;
		if (batch.length < pageSize) break;
	}
	return rows;
}

function toCsv(order: string[], rows: OneHotRow[]): string {
	const header = order.join(",") + ",Fraud_Label\n";
	let out = header;
	for (const r of rows) {
		const features = rowToFeatures(order, r);
		const label = Number(r["Fraud_Label"] ?? 0);
		const line = features.join(",") + "," + String(label) + "\n";
		out += line;
	}
	return out;
}

export async function POST() {
	try {
		// 1) Build dataset from one-hot table directly
		const order = loadFeatureOrder();
		const rows = await fetchAllRowsOneHot();
		if (!rows.length) {
			return NextResponse.json(
				{ error: "No labeled rows found" },
				{ status: 400 }
			);
		}
		const csv = toCsv(order, rows);

		// 2) Upload to Supabase Storage
		const db = supabaseAdmin;
		const bucket = "datasets";
		// Best-effort create bucket
		try {
			await db.storage.createBucket(bucket, { public: false });
		} catch {}

		const fileId = crypto.randomUUID();
		const key = `run-${fileId}.csv`;
		const { error: upErr } = await db.storage
			.from(bucket)
			.upload(key, csv, {
				contentType: "text/csv",
				upsert: true,
			});
		if (upErr) throw new Error(upErr.message);

		// Signed URL
		const { data: signed, error: signErr } = await db.storage
			.from(bucket)
			.createSignedUrl(key, 60 * 60); // 1 hour
		if (signErr) throw new Error(signErr.message);

		// 3) Enqueue training with dataset_url
		const enqueueResp = await fetch(`${BACKEND_URL}/train/enqueue`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ dataset_url: signed.signedUrl }),
		});
		const enqueueData = await enqueueResp.json();
		if (!enqueueResp.ok) {
			return NextResponse.json(
				{ error: enqueueData?.detail || "Backend enqueue failed" },
				{ status: enqueueResp.status }
			);
		}

		return NextResponse.json({
			job_id: enqueueData.job_id,
			storage_bucket: bucket,
			storage_key: key,
		});
	} catch (e: any) {
		return NextResponse.json(
			{ error: String(e?.message || e) },
			{ status: 500 }
		);
	}
}
