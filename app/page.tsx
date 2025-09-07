
// app/page.tsx
import Link from "next/link"
import { getBaseUrl } from "@/lib/baseUrl"

async function getLatest() {
  const baseUrl = await getBaseUrl()  // Now properly awaited
  const res = await fetch(`${baseUrl}/api/gallery?limit=3`, { cache: "no-store" })
  if (!res.ok) return []
  const data = (await res.json()) as { items?: { key: string; url: string }[] }
  return data.items ?? []
}

export default async function HomePage() {
  const latest = await getLatest()
  return (
   

<main>
      {/* Hero */}
      <section className="bg-[#0b0f19] py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-3 inline-flex rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-gray-300">
            Cloud-powered Gallery
          </div>
          <h1 className="text-pretty text-4xl font-semibold leading-tight md:text-6xl">
            <span className="bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
              Your Images,
            </span>{" "}
            <span className="bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
              Beautifully Stored
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-pretty text-sm text-gray-400 md:text-base">
            Upload, organize, and share your photos with our powerful cloud gallery built on AWS S3 for reliability and
            performance.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <Link
              href="/upload"
              className="rounded-md bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-2 text-sm font-medium text-white shadow hover:brightness-110"
            >
              Start Uploading
            </Link>
            <Link
              href="/gallery"
              className="rounded-md border border-white/20 px-4 py-2 text-sm font-medium text-gray-200 hover:bg-white/5"
            >
              View Gallery
            </Link>
          </div>
        </div>
      </section>

      {/* Latest */}
      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-pretty text-xl font-semibold text-gray-100">Latest uploads</h2>
        {latest.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">No uploads yet. Be the first to add one!</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            {latest.map((it) => (
              <div key={it.key} className="overflow-hidden rounded-lg border border-white/10 bg-[#0b0f19] shadow">
                <img
                  src={it.url || "/placeholder.svg?height=160&width=320&query=latest%20upload"}
                  alt="Latest uploaded image"
                  className="h-40 w-full object-cover"
                  crossOrigin="anonymous"
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl grid grid-cols-1 gap-4 px-4 pb-14 md:grid-cols-4">
        {[
          { title: "AWS S3 Integration", desc: "Seamlessly upload to Amazon S3 with automatic bucket management." },
          { title: "Lightning Fast", desc: "Optimized listing and signed URLs for fast delivery." },
          { title: "Secure Storage", desc: "Private by default with short-lived signed links." },
          { title: "Global CDN", desc: "Served via AWS infra for global performance." },
        ].map((f) => (
          <div key={f.title} className="rounded-xl border border-white/10 bg-[#0b0f19] p-4">
            <p className="text-sm font-medium text-gray-100">{f.title}</p>
            <p className="mt-1 text-xs text-gray-400">{f.desc}</p>
          </div>
        ))}
      </section>
    </main>
  )
}




