"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Camera } from "lucide-react"

const links = [
  { href: "/", label: "Home" },
  { href: "/upload", label: "Upload" },
  { href: "/gallery", label: "Gallery" },
]

export function Navbar() {
  const pathname = usePathname()
  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/10 bg-[#0b0f19]/80 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="inline-flex items-center gap-2 font-semibold tracking-tight text-white" aria-label="Smart Image Gallery Home">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-purple-600">
            <Camera size={16} className="text-white" />
          </span>
          <span className="text-sm md:text-base">Cloud Snap - Intelligent Image Gallery</span>
        </Link>
        <ul className="flex items-center gap-2">
          {links.map((l) => {
            const active = pathname === l.href
            return (
              <li key={l.href}>
                <Link
                  href={l.href}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-sm text-gray-200 transition border border-transparent",
                    active
                      ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow ring-1 ring-white/20"
                      : "hover:bg-white/5 hover:border-white/10",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {l.label}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </header>
  )
}

export default Navbar
