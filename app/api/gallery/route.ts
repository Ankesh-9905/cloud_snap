import { NextResponse } from "next/server"
import { ensureBucket, listImages, getSignedImageUrl } from "@/lib/s3"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET() {
  try {
    // Debug: Log environment variables (without exposing secrets)
    console.log("[DEBUG] Environment check:", {
      S3_BUCKET_NAME: !!process.env.S3_BUCKET_NAME,
      AWS_ACCESS_KEY_ID: !!process.env.AWS_ACCESS_KEY_ID,
      AWS_SECRET_ACCESS_KEY: !!process.env.AWS_SECRET_ACCESS_KEY,
      AWS_REGION: process.env.AWS_REGION || 'not-set',
    })

    // Check required environment variables
    const requiredEnvs = ['S3_BUCKET_NAME', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']
    const missingEnvs = requiredEnvs.filter(env => !process.env[env])
    
    if (missingEnvs.length > 0) {
      const message = `Missing AWS config: set ${missingEnvs.join(', ')}.`
      console.log("[v0] /api/gallery error:", message)
      return NextResponse.json(
        { error: "Configuration error", message },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      )
    }

    console.log("[DEBUG] Attempting to ensure bucket exists...")
    await ensureBucket()
    console.log("[DEBUG] Bucket check passed, listing images...")
    
    const items = await listImages("uploads/")
    console.log("[DEBUG] Found", items.length, "images")
    
    const data = await Promise.all(
      items.map(async (it) => ({
        key: it.key,
        size: it.size,
        lastModified: it.lastModified,
        url: await getSignedImageUrl(it.key),
        filename: it.key.split("/").pop() || it.key,
      })),
    )
    
    console.log("[DEBUG] Successfully processed", data.length, "items")
    return NextResponse.json(
      { items: data, count: data.length },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } },
    )
  } catch (err: any) {
    const message = String(err?.message || err)
    console.log("[v0] /api/gallery error:", message)
    console.log("[v0] Full error object:", err)
    
    // Enhanced error hints
    let hint: string | undefined
    
    if (message.includes("fetch failed") || message.includes("ENOTFOUND") || message.includes("ECONNREFUSED")) {
      hint = "Network connectivity issue. Check your internet connection and AWS region configuration."
    } else if (message.includes("AccessDenied") || message.includes("not accessible")) {
      hint = "The bucket name is likely taken by another account or your IAM user lacks s3:HeadBucket access. Pick a unique S3_BUCKET_NAME you own or update credentials."
    } else if (message.includes("globally unique")) {
      hint = "Choose a different S3_BUCKET_NAME; bucket names are global."
    } else if (message.includes("InvalidAccessKeyId")) {
      hint = "Your AWS_ACCESS_KEY_ID is invalid."
    } else if (message.includes("SignatureDoesNotMatch")) {
      hint = "Your AWS_SECRET_ACCESS_KEY is incorrect."
    } else if (message.includes("NoSuchBucket")) {
      hint = "The specified S3 bucket does not exist in the configured region."
    }

    return NextResponse.json(
      { error: "Gallery fetch failed", message, hint },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    )
  }
}