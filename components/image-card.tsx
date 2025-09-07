"use client"

export function ImageCard({
  src,
  alt,
  onClick,
}: {
  src: string
  alt: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative overflow-hidden rounded-lg bg-white shadow transition hover:-translate-y-1 hover:shadow-blue-200"
    >
      <img
        src={src || "/placeholder.svg?height=192&width=320&query=placeholder%20image"}
        alt={alt}
        className="h-48 w-full object-cover transition duration-200 group-hover:scale-105"
        loading="lazy"
      />
      <span className="pointer-events-none absolute inset-0 ring-0 ring-inset ring-teal-300/0 group-hover:ring-8 group-hover:ring-teal-300/30" />
    </button>
  )
}
