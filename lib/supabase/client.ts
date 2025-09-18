// lib/supabase/client.ts
"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js"; // ← type comes from supabase-js

let cached: SupabaseClient | null = null;

// 🔧 tiny: strip trailing slashes to avoid bad websocket URL
const RAW_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const URL = RAW_URL ? RAW_URL.replace(/\/+$/, "") : undefined;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (process.env.NODE_ENV === "development") {
	if (!URL)
		console.error(
			"[Supabase] Missing NEXT_PUBLIC_SUPABASE_URL (.env.local)"
		);
	if (!ANON)
		console.error(
			"[Supabase] Missing NEXT_PUBLIC_SUPABASE_ANON_KEY (.env.local)"
		);
}

export function createClient(): SupabaseClient {
	if (!cached) {
		if (!URL || !ANON) {
			throw new Error(
				"Supabase env vars missing. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and restart."
			);
		}
		cached = createBrowserClient(URL, ANON);
	}
	return cached;
}

// (If your code uses getSupabaseBrowserClient, keep/export it but just return createClient())
export const getSupabaseBrowserClient = createClient;
