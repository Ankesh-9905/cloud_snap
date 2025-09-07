// lib/baseUrl.ts
import { headers } from "next/headers"

export async function getBaseUrl(): Promise<string> {
  if (typeof window !== "undefined") {
    // Running in the browser → relative URLs are fine
    return ""
  }

  // Prefer env var if available
  if (process.env.NEXT_PUBLIC_BASE_URL) {
    return process.env.NEXT_PUBLIC_BASE_URL
  }

  // Now properly await headers()
  const headersList = await headers()
  const host = headersList.get("host") ?? "localhost:3000"
  const protocol = process.env.NODE_ENV === "development" ? "http" : "https"
  return `${protocol}://${host}`
}
