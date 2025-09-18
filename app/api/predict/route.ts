import { type NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/server";

const BACKEND_URL =
	process.env.BACKEND_URL || "http://127.0.0.1:8000";

export async function POST(request: NextRequest) {
	try {
		const body = await request.json();

		// Require full 32-length numeric features array (no placeholders)
		const features: unknown = body?.features;
		if (!Array.isArray(features) || features.length !== 32) {
			return NextResponse.json(
				{ error: "Expected 32 features" },
				{ status: 400 }
			);
		}
		// Validate all numbers
		for (const v of features) {
			if (typeof v !== "number" || !Number.isFinite(v)) {
				return NextResponse.json(
					{ error: "All features must be finite numbers" },
					{ status: 400 }
				);
			}
		}

		if (!Array.isArray(features) || features.length !== 32) {
			return NextResponse.json(
				{ error: "Expected 32 features" },
				{ status: 400 }
			);
		}

    const resp = await fetch(`${BACKEND_URL}/predict`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ features }),
		});

		const data = await resp.json();

		if (!resp.ok) {
			return NextResponse.json(
				{ error: data?.detail || "Backend error" },
				{ status: resp.status }
			);
		}

		// Insert record in Supabase (server-side, avoids CORS)
    try {
			const db = supabaseAdmin;
			const nowIso = new Date().toISOString();
      const fraudLabelNum: number | null =
        typeof body?.fraudLabel === "number" && (body.fraudLabel === 0 || body.fraudLabel === 1)
          ? body.fraudLabel
          : null;
			const payload = {
				transaction_amount: features[0] ?? 0,
				merchant_name: "", // optional cosmetic
				location: "",
				card_type: "",
				transaction_time: nowIso,
				prediction_result: data.result,
				confidence_score: data.confidence ?? 0,
				account_balance: features[1] ?? null,
				ip_address_flag: features[2] ?? null,
				previous_fraudulent_activity: features[3] ?? null,
				daily_transaction_count: features[4] ?? null,
				avg_transaction_amount_7d: features[5] ?? null,
				failed_transaction_count_7d: features[6] ?? null,
				card_age: features[7] ?? null,
				transaction_distance: features[8] ?? null,
				risk_score: features[9] ?? null,
				is_weekend: features[10] ?? null,
				transaction_type:
					["ATM Withdrawal", "Bank Transfer", "Online", "POS"][
						features.slice(11, 15).findIndex((v: number) => v === 1)
					] ?? null,
				device_type:
					["Laptop", "Mobile", "Tablet"][
						features.slice(15, 18).findIndex((v: number) => v === 1)
					] ?? null,
				location_category:
					["London", "Mumbai", "New York", "Sydney", "Tokyo"][
						features.slice(18, 23).findIndex((v: number) => v === 1)
					] ?? null,
				merchant_category:
					[
						"Clothing",
						"Electronics",
						"Groceries",
						"Restaurants",
						"Travel",
					][
						features.slice(23, 28).findIndex((v: number) => v === 1)
					] ?? null,
				authentication_method:
					["Biometric", "OTP", "PIN", "Password"][
						features.slice(28, 32).findIndex((v: number) => v === 1)
					] ?? null,
				features_json: JSON.stringify(features),
				model_action: data.action ?? null,
				probabilities: Array.isArray(data.probabilities)
					? data.probabilities
					: null,
				q_values: Array.isArray(data.q_values) ? data.q_values : null,
				scaled_indices: Array.isArray(data.scaled_indices)
					? data.scaled_indices
					: null,
				model_version: "dqn-best",
        fraud_label: fraudLabelNum,
			};
			await db.from("fraud_detections").insert(payload);
			// events stream
			await db.from("events").insert({
				message: `Prediction: ${data.result} (${Math.round(
					(data.confidence || 0) * 100
				)}%)`,
			});
		} catch (e) {
			// non-blocking
		}

		// Normalize to the shape the page expects minimally
		return NextResponse.json({
			result: data.result,
			confidence: data.confidence,
			action: data.action,
		});
	} catch (error) {
		console.error("Proxy prediction error:", error);
		return NextResponse.json(
			{ error: "Internal server error" },
			{ status: 500 }
		);
	}
}
