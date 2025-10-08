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

  // Smart color filter: dominant color extraction and filtering
  const [selectedColor, setSelectedColor] = useState<string>("all")
  const colorByKeyRef = useRef<Record<string, string>>({})

  const colorBuckets = [
    { id: "red", label: "Red", class: "bg-red-500" },
    { id: "orange", label: "Orange", class: "bg-orange-500" },
    { id: "yellow", label: "Yellow", class: "bg-yellow-400" },
    { id: "green", label: "Green", class: "bg-green-500" },
    { id: "blue", label: "Blue", class: "bg-blue-500" },
    { id: "purple", label: "Purple", class: "bg-purple-500" },
    { id: "pink", label: "Pink", class: "bg-pink-500" },
    { id: "brown", label: "Brown", class: "bg-amber-800" },
    { id: "gray", label: "Gray", class: "bg-gray-500" },
  ] as const

  const classifyColor = (r: number, g: number, b: number): string => {
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const v = max / 255
    const s = max === 0 ? 0 : (max - min) / max
    let h = 0
    if (max === min) h = 0
    else if (max === r) h = (60 * ((g - b) / (max - min)) + 360) % 360
    else if (max === g) h = 60 * ((b - r) / (max - min)) + 120
    else h = 60 * ((r - g) / (max - min)) + 240
    if (v < 0.2) return "gray"
    if (s < 0.2) return "gray"
    if (h < 15 || h >= 345) return "red"
    if (h < 45) return "orange"
    if (h < 70) return "yellow"
    if (h < 170) return "green"
    if (h < 255) return "blue"
    if (h < 295) return "purple"
    if (h < 330) return "pink"
    return "brown"
  }

  const extractDominantColor = async (url: string): Promise<{ r: number; g: number; b: number } | null> => {
    return new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.src = url
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas")
          const ctx = canvas.getContext("2d", { willReadFrequently: true })
          if (!ctx) return resolve(null)
          const width = 64
          const height = 64
          canvas.width = width
          canvas.height = height
          ctx.drawImage(img, 0, 0, width, height)
          const data = ctx.getImageData(0, 0, width, height).data
          let r = 0, g = 0, b = 0, count = 0
          for (let i = 0; i < data.length; i += 4) {
            const alpha = data[i + 3]
            if (alpha < 128) continue
            r += data[i]
            g += data[i + 1]
            b += data[i + 2]
            count += 1
          }
          if (count === 0) return resolve(null)
          resolve({ r: Math.round(r / count), g: Math.round(g / count), b: Math.round(b / count) })
        } catch {
          resolve(null)
        }
      }
      img.onerror = () => resolve(null)
    })
  }

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      const entries = items.slice(0, 200) // cap processing
      for (const it of entries) {
        if (!it || !it.key) continue
        if (colorByKeyRef.current[it.key]) continue
        const url = (it as any).url as string | undefined
        if (!url) continue
        const rgb = await extractDominantColor(url)
        if (cancelled) return
        if (rgb) {
          const bucket = classifyColor(rgb.r, rgb.g, rgb.b)
          colorByKeyRef.current[it.key] = bucket
        }
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [items])

  const filteredItems = useMemo(() => {
    if (selectedColor === "all") return items
    return items.filter((it: any) => colorByKeyRef.current[it.key] === selectedColor)
  }, [items, selectedColor])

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
    return <p className="text-gray-300">Loading images...</p>
  }

  if (items.length === 0) {
    return (
      <div className="grid place-items-center rounded-xl border border-dashed border-white/15 bg-[#0b0f19]/60 p-12 text-center backdrop-blur">
        <div>
          <p className="text-lg font-medium text-gray-100">No images yet</p>
          <p className="text-sm text-gray-400">Upload your first image on the Upload page.</p>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Color Filter Bar */}
      <div className="mb-4 flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedColor("all")}
          className={`rounded-full border px-3 py-1 text-xs transition ${
            selectedColor === "all" ? "border-white/20 bg-white/10 text-white" : "border-white/10 text-gray-300 hover:bg-white/5"
          }`}
        >
          All
        </button>
        {colorBuckets.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setSelectedColor(c.id)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition ${
              selectedColor === c.id ? "border-white/20 bg-white/10 text-white" : "border-white/10 text-gray-300 hover:bg-white/5"
            }`}
            aria-pressed={selectedColor === c.id}
          >
            <span className={`inline-block h-3 w-3 rounded-full ${c.class}`} />
            {c.label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {filteredItems.map((it: any) => (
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
