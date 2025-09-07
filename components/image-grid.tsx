"use client"

import useSWRInfinite from "swr/infinite"
import { useEffect, useMemo, useRef, useState } from "react"
import type { GalleryItem, GalleryResponse } from "@/lib/types"
import { ImageCard } from "./image-card"
import { Modal } from "./modal"

const fetcher = async (url: string) => {
  const res = await fetch(url, { cache: "no-store" })
  if (!res.ok) {
    const text = await res.text().catch(() => "")
    throw new Error(text || `Request failed: ${res.status}`)
  }
  const json = await res.json()
  if (!json || !Array.isArray(json.items)) {
    throw new Error("Invalid gallery response")
  }
  return json
}

export function ImageGrid() {
  const getKey = (pageIndex: number, previousPageData: GalleryResponse | null) => {
    if (previousPageData && !previousPageData.nextToken) return null
    const token = pageIndex === 0 ? "" : previousPageData?.nextToken || ""
    const qs = new URLSearchParams()
    qs.set("limit", "20")
    if (token) qs.set("token", token)
    return `/api/gallery?${qs.toString()}`
  }

  const { data, size, setSize, isValidating, error } = useSWRInfinite<GalleryResponse>(getKey, fetcher)

  const items = useMemo(() => {
    if (!data) return []
    const merged = data.flatMap((d: any) => (d && Array.isArray(d.items) ? d.items : []))
    return merged.filter((it: any) => it && typeof it.key === "string")
  }, [data])

  const [open, setOpen] = useState(false)
  const [active, setActive] = useState<GalleryItem | null>(null)

  const sentinelRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!sentinelRef.current) return
    const el = sentinelRef.current
    const observer = new IntersectionObserver(
      (entries) => {
        const first = entries[0]
        const lastPage = data && !data[data.length - 1]?.nextToken
        if (first.isIntersecting && !lastPage && !isValidating) {
          setSize(size + 1)
        }
      },
      { rootMargin: "600px" },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [data, isValidating, setSize, size])

  if (error) {
    return <p className="text-red-600">Failed to load gallery.</p>
  }

  if (!data && isValidating) {
    return <p className="text-gray-600">Loading images...</p>
  }

  if (items.length === 0) {
    return (
      <div className="grid place-items-center rounded-lg border border-dashed border-gray-300 p-12 text-center">
        <div>
          <p className="text-lg font-medium text-gray-800">No images yet</p>
          <p className="text-sm text-gray-600">Upload your first image on the Upload page.</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {items.map((it: any) => (
          <ImageCard
            key={it.key}
            src={it?.url || "/placeholder.svg?height=192&width=320&query=uploaded%20image"}
            alt={"Uploaded image"}
            onClick={() => {
              setActive(it)
              setOpen(true)
            }}
          />
        ))}
      </div>
      <div ref={sentinelRef} className="h-12" />
      <Modal open={open} onOpenChange={setOpen}>
        {active && (
          <img
            src={active.url || "/placeholder.svg?height=600&width=900&query=large%20uploaded%20image"}
            alt={"Expanded uploaded image"}
            className="max-h-[80vh] w-full rounded object-contain"
            crossOrigin="anonymous"
          />
        )}
      </Modal>
    </>
  )
}
