// import { createServerClient } from "@supabase/ssr"
// import { cookies } from "next/headers"

// /**
//  * Especially important if using Fluid compute: Don't put this client in a
//  * global variable. Always create a new client within each function when using
//  * it.
//  */
// export async function createClient() {
//   const cookieStore = await cookies()

//   return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
//     cookies: {
//       getAll() {
//         return cookieStore.getAll()
//       },
//       setAll(cookiesToSet) {
//         try {
//           cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
//         } catch {
//           // The "setAll" method was called from a Server Component.
//           // This can be ignored if you have middleware refreshing
//           // user sessions.
//         }
//       },
//     },
//   })
// }

// lib/supabase/serverAdmin.ts
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY!; // server-only!

if (process.env.NODE_ENV === "development") {
	if (!url)
		console.error(
			"[Supabase] Missing NEXT_PUBLIC_SUPABASE_URL for serverAdmin"
		);
	if (!key)
		console.error(
			"[Supabase] Missing SUPABASE_SERVICE_ROLE_KEY for serverAdmin"
		);
}

export const supabaseAdmin = createClient(url, key, {
	auth: { persistSession: false },
});
