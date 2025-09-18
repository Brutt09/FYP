import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const form = await request.formData()
    const file = form.get("file") as File | null
    if (!file) {
      return NextResponse.json({ error: "Missing file" }, { status: 400 })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const exportsDir = path.join(process.cwd(), "exports")
    if (!fs.existsSync(exportsDir)) fs.mkdirSync(exportsDir, { recursive: true })
    const target = path.join(exportsDir, file.name)
    fs.writeFileSync(target, buffer)
    return NextResponse.json({ ok: true, path: target, name: file.name, size: buffer.length })
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 })
  }
}


