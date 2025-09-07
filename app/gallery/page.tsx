import { ImageGrid } from "@/components/image-grid"

async function getCount() {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL ?? ""}/api/gallery?limit=200`, {
      cache: "no-store",
    })
    if (!res.ok) return 0
    const data = (await res.json()) as { items?: unknown[] }
    return Array.isArray(data.items) ? data.items.length : 0
  } catch {
    return 0
  }
}

export default async function GalleryPage() {
  const count = await getCount()
  return (
    <main>
      <section className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-pretty text-3xl font-semibold leading-tight text-white md:text-4xl">
              <span className="bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
                Image Gallery
              </span>
            </h1>
            <p className="mt-1 text-sm text-gray-400">
              {count} {count === 1 ? "image" : "images"} in your cloud storage
            </p>
          </div>
          <div className="mt-1">
            <span className="inline-flex items-center rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-gray-200">
              {count} {count === 1 ? "File" : "Files"}
            </span>
          </div>
        </div>

        <div className="mt-6">
          <ImageGrid />
        </div>
      </section>
    </main>
  )
}
