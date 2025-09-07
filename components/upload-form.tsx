"use client"

import type React from "react"
import { useRef, useState } from "react"
import toast, { Toaster } from "react-hot-toast"
import { useRouter } from "next/navigation"

const MAX_SIZE_BYTES = 5 * 1024 * 1024
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"]

export function UploadForm() {
  const [file, setFile] = useState<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [progress, setProgress] = useState(0)
  const [uploading, setUploading] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const router = useRouter()

  const onFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const f = files[0]
    if (!ACCEPTED.includes(f.type)) {
      toast.error("Only JPG, PNG, WebP, and GIF are allowed")
      return
    }
    if (f.size > MAX_SIZE_BYTES) {
      toast.error("File size exceeds 5MB limit")
      return
    }
    setFile(f)
  }

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    onFiles(e.dataTransfer.files)
  }

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(true)
  }

  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
  }

  const upload = async () => {
    if (!file) {
      toast.error("Select a file first")
      return
    }
    setUploading(true)
    setProgress(0)
    try {
      const form = new FormData()
      form.append("file", file)

      // Use XHR to track upload progress
      const xhr = new XMLHttpRequest()
      xhr.open("POST", "/api/upload")
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const pct = Math.round((event.loaded / event.total) * 100)
          setProgress(pct)
        }
      }
      xhr.onreadystatechange = () => {
        if (xhr.readyState === 4) {
          setUploading(false)
          if (xhr.status >= 200 && xhr.status < 300) {
            toast.success("Upload complete")
            setFile(null)
            setProgress(0)
            router.push("/gallery")
          } else {
            try {
              const resp = JSON.parse(xhr.responseText)
              toast.error(resp?.error || "Upload failed")
            } catch {
              toast.error("Upload failed")
            }
          }
        }
      }
      xhr.send(form)
    } catch {
      setUploading(false)
      toast.error("Upload failed")
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      <Toaster position="top-right" />
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        role="button"
        tabIndex={0}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 transition ${
          dragActive ? "border-teal-400 bg-teal-50" : "border-gray-300 hover:border-teal-400"
        }`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
        aria-label="File upload drop zone"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => onFiles(e.target.files)}
        />
        <div className="text-center">
          <p className="text-balance text-lg font-medium text-gray-800">Drag & drop your image</p>
          <p className="text-sm text-gray-600">JPG, PNG, WebP, or GIF up to 5MB</p>
          {file && (
            <p className="mt-2 text-sm text-gray-800">
              Selected: <span className="font-medium">{file.name}</span>
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          onClick={upload}
          disabled={uploading}
          className="rounded-md bg-gradient-to-r from-blue-600 to-teal-500 px-4 py-2 text-white shadow transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {uploading ? "Uploading..." : "Upload"}
        </button>
        {uploading || progress > 0 ? (
          <div className="w-1/2">
            <div className="h-2 w-full rounded bg-gray-200">
              <div className="h-2 rounded bg-teal-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1 text-right text-xs text-gray-600">{progress}%</p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
