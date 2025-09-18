import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET() {
  try {
    const cwd = process.cwd()
    const candidates = [
      path.join(cwd, "exports"),
      path.join(cwd, ".next", "exports"),
    ]
    const results: { name: string; path: string; size: number }[] = []
    for (const dir of candidates) {
      if (!fs.existsSync(dir)) continue
      const files = fs.readdirSync(dir)
      for (const f of files) {
        if (f.toLowerCase().endsWith(".csv")) {
          const full = path.join(dir, f)
          try {
            const st = fs.statSync(full)
            results.push({ name: f, path: full, size: st.size })
          } catch {}
        }
      }
    }
    return NextResponse.json({ datasets: results })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}


