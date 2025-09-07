export const dynamic = "force-dynamic"
export const revalidate = 0

import { type NextRequest, NextResponse } from "next/server"
import { ensureBucket, uploadBufferToS3, getSignedImageUrl } from "@/lib/s3"

const MAX_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]

export async function POST(req: NextRequest) {
  console.log("[upload] Starting upload process...")
  
  try {
    const formData = await req.formData()
    const file = formData.get("file")

    if (!file || !(file instanceof File)) {
      console.log("[upload] No file provided")
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    }

    console.log(`[upload] File received: ${file.name}, size: ${file.size}, type: ${file.type}`)

    if (!ALLOWED_TYPES.includes(file.type)) {
      console.log(`[upload] Invalid file type: ${file.type}`)
      return NextResponse.json({ error: "Only JPG, PNG, WebP, or GIF are allowed" }, { status: 400 })
    }

    if (file.size > MAX_SIZE_BYTES) {
      console.log(`[upload] File too large: ${file.size} bytes`)
      return NextResponse.json({ error: "File size exceeds 5MB limit" }, { status: 400 })
    }

    // Check environment variables first
    const requiredEnvs = ['S3_BUCKET_NAME', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']
    const missingEnvs = requiredEnvs.filter(env => !process.env[env])
    
    if (missingEnvs.length > 0) {
      console.log(`[upload] Missing environment variables: ${missingEnvs.join(', ')}`)
      return NextResponse.json(
        { error: "Server configuration error", message: `Missing: ${missingEnvs.join(', ')}` },
        { status: 500 }
      )
    }

    console.log("[upload] Ensuring bucket exists...")
    await ensureBucket()

    const mimeToExt: Record<string, string> = {
      "image/png": "png",
      "image/jpeg": "jpg", 
      "image/webp": "webp",
      "image/gif": "gif",
    }
    
    const ext = mimeToExt[file.type] || "jpg"
    const id = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)
    const key = `uploads/${id}.${ext}`
    
    console.log(`[upload] Generated key: ${key}`)
    
    const buffer = await file.arrayBuffer()
    console.log(`[upload] Buffer created: ${buffer.byteLength} bytes`)

    await uploadBufferToS3(key, buffer, file.type)
    const url = await getSignedImageUrl(key)

    console.log(`[upload] Upload completed successfully: ${key}`)
    return NextResponse.json(
      { key, url },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } },
    )
  } catch (err: any) {
    const errorMessage = err?.message || String(err)
    console.error("[upload] Upload failed:", err)
    
    // Provide more specific error messages
    let userMessage = "Upload failed"
    let statusCode = 500
    
    if (errorMessage.includes("ECONNRESET") || errorMessage.includes("fetch failed")) {
      userMessage = "Network error during upload. Please check your internet connection and try again."
    } else if (errorMessage.includes("AccessDenied")) {
      userMessage = "Permission denied. Please check your AWS credentials."
    } else if (errorMessage.includes("InvalidBucketName")) {
      userMessage = "Invalid bucket name configuration."
    } else if (errorMessage.includes("NoSuchBucket")) {
      userMessage = "S3 bucket does not exist."
    } else if (errorMessage.includes("SignatureDoesNotMatch")) {
      userMessage = "Invalid AWS credentials."
    }
    
    return NextResponse.json({ 
      error: userMessage,
      details: errorMessage 
    }, { status: statusCode })
  }
}