import { NextResponse } from "next/server"
import { spawn } from "child_process"

export async function GET() {
  try {
    const result = await runEvaluation({ returnRows: true })
    return NextResponse.json(result)
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}))
    const { csvPath, threshold, bestRunDir, returnRows } = body || {}
    const result = await runEvaluation({ csvPath, threshold, bestRunDir, returnRows: !!returnRows })
    return NextResponse.json(result)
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
        env: {
          ...process.env,
          BEST_RUN_DIR: bestRunDir || process.env.BEST_RUN_DIR || "",
        },
      })

      const payload = JSON.stringify({ csvPath, threshold, bestRunDir, returnRows })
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
          if (parsed && ("accuracy" in parsed || "error" in parsed)) {
            resolve(parsed)
          } else {
            resolve({ error: err || "Unknown evaluation output" })
          }
        } catch (e) {
          resolve({ error: err || `Failed to parse evaluation output: ${String(e)}` })
        }
      })
    } catch (e) {
      resolve({ error: String(e) })
    }
  })
}


