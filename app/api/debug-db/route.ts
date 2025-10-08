import { NextResponse } from "next/server"
import { listImagesFromDB } from "@/lib/aws"

export async function GET() {
  try {
    const items = await listImagesFromDB()
    
    return NextResponse.json({
      totalCount: items.length,
      items: items,
      firstItemKeys: items.length > 0 ? Object.keys(items[0]) : [],
      firstItem: items.length > 0 ? items[0] : null
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}