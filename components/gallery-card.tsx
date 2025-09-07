import Image from "next/image"

type Props = {
  url: string
  name: string
  sizeMB?: string
  date?: string
}

export function GalleryCard({ url, name, sizeMB, date }: Props) {
  return (
    <div className="overflow-hidden rounded-xl border border-white/5 bg-[#0b0f19] shadow-sm">
      <div className="relative aspect-[4/3] w-full">
        <Image
          src={url || "/placeholder.svg?height=240&width=320&query=gallery%20image"}
          alt={name}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        />
      </div>
      <div className="flex items-center justify-between bg-[#0f1625] px-3 py-2">
        <div className="min-w-0">
          <p className="truncate text-sm text-gray-200">{name}</p>
          {(date || sizeMB) && (
            <p className="truncate text-xs text-gray-400">
              {date ? date : ""} {date && sizeMB ? " • " : ""} {sizeMB ? sizeMB : ""}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
