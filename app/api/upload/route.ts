import { NextRequest, NextResponse } from "next/server"
import { ensureBucket, uploadBufferToS3, saveMetadataToDB } from "@/lib/aws"
import sharp from "sharp"

const MAX_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData()
    const file = formData.get("file")
    if (!file || !(file instanceof File)) 
      return NextResponse.json({ error: "No file provided" }, { status: 400 })
    if (!ALLOWED_TYPES.includes(file.type)) 
      return NextResponse.json({ error: "Invalid file type" }, { status: 400 })
    if (file.size > MAX_SIZE_BYTES) 
      return NextResponse.json({ error: "File size exceeds 5MB" }, { status: 400 })

    await ensureBucket()

    const mimeToExt: Record<string, string> = { 
      "image/png": "png", 
      "image/jpeg": "jpg", 
      "image/webp": "webp", 
      "image/gif": "gif" 
    }
    const ext = mimeToExt[file.type] || "jpg"
    const imageId = globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)
    const key = `uploads/${imageId}.${ext}`
    const buffer = await file.arrayBuffer()

    // Upload original
    await uploadBufferToS3(key, buffer, file.type)

    // Generate & upload thumbnail (300px width)
    const thumbBuffer = await sharp(Buffer.from(buffer)).resize({ width: 300 }).toBuffer()
    const thumbKey = `thumbs/${imageId}.jpg`
    await uploadBufferToS3(thumbKey, thumbBuffer, "image/jpeg")

    // Save metadata including thumbnail
    const now = new Date().toISOString()
    await saveMetadataToDB({ 
      imageId, 
      key, 
      thumbKey, 
      size: file.size, 
      lastModified: now 
    })

    return NextResponse.json({ 
      success: true,
      message: "Image uploaded successfully!",
      imageId, 
      key, 
      thumbKey, 
      size: file.size, 
      lastModified: now 
    })
  } catch (err: any) {
    console.error("[upload] Upload failed:", err)
    return NextResponse.json({ 
      success: false,
      error: "Upload failed", 
      details: err.message || String(err) 
    }, { status: 500 })
  }
}