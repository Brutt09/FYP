import { NextResponse } from "next/server"
import { spawn } from "child_process"
import { supabaseAdmin } from "@/lib/supabase/server"

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const { csvPath, threshold, bestRunDir } = body || {}
    const result = await runEvaluation({ csvPath, threshold, bestRunDir, returnRows: true })
    if (result?.error) return NextResponse.json(result, { status: 400 })

    const rows: any[] = Array.isArray(result?.rows) ? result.rows : []
    let inserted = 0
    for (const r of rows) {
      try {
        const payload: any = {
          transaction_amount: 0,
          merchant_name: 'batch',
          card_type: 'unknown',
          location: 'unknown',
          transaction_time: new Date().toISOString(),
          prediction_result: r?.predictedFraud ? 'fraud' : 'safe',
          confidence_score: r?.confidence ?? 0,
        }
        const { error } = await supabaseAdmin.from('fraud_detections').insert(payload)
        if (!error) inserted++
      } catch {}
    }
    return NextResponse.json({ ok: true, inserted, metrics: result })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

async function runEvaluation({
  csvPath,
  threshold,
  bestRunDir,
  returnRows,
}: {
  csvPath?: string
  threshold?: number
  bestRunDir?: string
  returnRows?: boolean
}): Promise<any> {
  return new Promise((resolve) => {
    try {
      const pythonExe = process.env.PYTHON || "python"
      const scriptPath = process.cwd() + "/scripts/evaluate_csv.py"
      const child = spawn(pythonExe, [scriptPath], {
        stdio: ["pipe", "pipe", "pipe"],
        env: { ...process.env, BEST_RUN_DIR: bestRunDir || process.env.BEST_RUN_DIR || "" },
      })
      const payload = JSON.stringify({ csvPath, threshold, bestRunDir, returnRows: !!returnRows })
      child.stdin.write(payload)
      child.stdin.end()
      let out = ""
      let err = ""
      child.stdout.on("data", (d) => (out += d.toString()))
      child.stderr.on("data", (d) => (err += d.toString()))
      child.on("error", (e) => resolve({ error: String(e) }))
      child.on("close", () => {
        try {
          const parsed = JSON.parse(out || "{}")
          if (parsed && ("accuracy" in parsed || "error" in parsed)) resolve(parsed)
          else resolve({ error: err || "Unknown evaluation output" })
        } catch (e) {
          resolve({ error: err || `Failed to parse evaluation output: ${String(e)}` })
        }
      })
    } catch (e) {
      resolve({ error: String(e) })
    }
  })
}


