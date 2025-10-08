import { NextRequest, NextResponse } from "next/server"
import { getImageFromS3 } from "@/lib/aws"

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get("key")
  
  // Fix: Check if key exists and is not "undefined"
  if (!key || key === "undefined") {
    return NextResponse.json({ error: "Missing or invalid key" }, { status: 400 })
  }

  try {
    const { body, contentType } = await getImageFromS3(key)

    const res = new NextResponse(Buffer.from(body))
    res.headers.set("Content-Type", contentType)
    res.headers.set("Cache-Control", "public, max-age=31536000, immutable")
    return res
  } catch (err: any) {
    console.error("[image] Fetch failed:", err)
    return NextResponse.json({ 
      error: "Failed to load image", 
      details: err.message || String(err) 
    }, { status: 500 })
  }
}