import { NextResponse } from "next/server"
import { listImagesFromDB } from "@/lib/aws"

export async function GET() {
  try {
    const items = await listImagesFromDB()
    console.log("🟡 [GALLERY API] Raw DB items count:", items.length)

    // Filter out invalid entries and remove duplicates based on key
    const uniqueItems = items
      .filter(item => item.key && item.key !== 'unknown' && item.key.startsWith('uploads/'))
      .filter((item, index, self) => 
        index === self.findIndex(t => t.key === item.key)
      )

    console.log("🟡 [GALLERY API] After filtering:", uniqueItems.length)

    // Sort newest first
    uniqueItems.sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime())

    const response = uniqueItems.map(i => ({
      imageId: i.imageId,
      key: i.key,
      thumbKey: i.thumbKey || i.key,
      size: i.size,
      lastModified: i.lastModified
    }))

    console.log("🟢 [GALLERY API] Final unique items:", response.length)
    return NextResponse.json(response)
    
  } catch (err: any) {
    console.error("[gallery] Fetch failed:", err)
    return NextResponse.json(
      { error: "Failed to fetch gallery", details: err.message || String(err) },
      { status: 500 }
    )
  }
}