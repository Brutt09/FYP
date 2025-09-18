import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET() {
  try {
    const base = process.env.BEST_RUN_DIR || path.join(process.cwd(), "models", "best_run")
    const bestModel = path.join(base, "best_model.zip")
    const scaler = path.join(base, "scaler.pkl")
    const features = path.join(base, "dqn_features.json")

    const exists = (p: string) => fs.existsSync(p)
    const stat = (p: string) => {
      try {
        const s = fs.statSync(p)
        return { size: s.size, mtime: s.mtime.toISOString() }
      } catch {
        return null
      }
    }

    let featureList: string[] | null = null
    if (exists(features)) {
      try {
        const raw = JSON.parse(fs.readFileSync(features, "utf-8"))
        const keys = ["features", "feature_names", "columns", "column_order"]
        for (const k of keys) {
          if (Array.isArray(raw?.[k])) {
            featureList = raw[k].filter((x: any) => typeof x === "string")
            break
          }
        }
      } catch {}
    }

    return NextResponse.json({
      base,
      files: {
        best_model: exists(bestModel) ? { path: bestModel, ...stat(bestModel) } : null,
        scaler: exists(scaler) ? { path: scaler, ...stat(scaler) } : null,
        dqn_features: exists(features) ? { path: features, ...stat(features) } : null,
      },
      featureCount: featureList ? featureList.length : null,
      features: featureList,
    })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}


