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
      className="group relative overflow-hidden rounded-xl border border-white/10 bg-[#0b0f19]/80 shadow backdrop-blur transition hover:-translate-y-0.5 hover:border-white/20"
    >
      <img
        src={src || "/placeholder.svg?height=192&width=320&query=placeholder%20image"}
        alt={alt}
        className="h-48 w-full object-cover transition duration-300 group-hover:scale-105"
        loading="lazy"
      />
      <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
    </button>
  )
}
