import "server-only"
import { NextResponse } from "next/server"
import { AwsClient } from "aws4fetch"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const key = searchParams.get("key")
    if (!key) {
      return NextResponse.json({ error: "Missing key" }, { status: 400 })
    }

    const accessKeyId = process.env.AWS_ACCESS_KEY_ID
    const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY
    const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"
    const bucket = process.env.S3_BUCKET_NAME
    if (!accessKeyId || !secretAccessKey || !bucket) {
      return NextResponse.json({ error: "S3 is not configured" }, { status: 500 })
    }

    const host = region === "us-east-1" ? `${bucket}.s3.amazonaws.com` : `${bucket}.s3.${region}.amazonaws.com`
    const objUrl = `https://${host}/${encodeURIComponent(key)}`

    const client = new AwsClient({ region, service: "s3", accessKeyId, secretAccessKey })
    const s3Res = await client.fetch(objUrl, { method: "GET" })

    if (!s3Res.ok) {
      const txt = await s3Res.text().catch(() => "")
      console.log("[v0] /api/image fetch error:", s3Res.status, txt)
      return NextResponse.json({ error: "Image fetch failed" }, { status: 502 })
    }

    return new NextResponse(s3Res.body, {
      status: 200,
      headers: {
        "Content-Type": s3Res.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "private, no-store",
      },
    })
  } catch (err: any) {
    console.log("[v0] /api/image error:", err?.message || err)
    return NextResponse.json({ error: "Image fetch failed" }, { status: 500 })
  }
}
