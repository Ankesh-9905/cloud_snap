"use client"

import type React from "react"
import { useRef, useState } from "react"
import toast, { Toaster } from "react-hot-toast"
import { useRouter } from "next/navigation"

const MAX_SIZE_BYTES = 5 * 1024 * 1024
const ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"]

interface UploadFormProps {
  onUploadSuccess?: (data: { imageId: string; key: string }) => void
}

export function UploadForm({ onUploadSuccess }: UploadFormProps) {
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
            try {
              const response = JSON.parse(xhr.responseText)
              
              // REMOVED: toast.success("Upload complete!") - This was causing duplicate popup
              
              // Call the success callback if provided
              if (onUploadSuccess) {
                onUploadSuccess(response)
              }
              
              setFile(null)
              setProgress(0)
              
              // Optional: Auto-redirect to gallery after success
              // router.push("/gallery")
              
            } catch (error) {
              toast.error("Upload complete! (Failed to parse response)")
            }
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

  const resetFile = () => {
    setFile(null)
    if (inputRef.current) {
      inputRef.current.value = ""
    }
  }

  return (
    <div className="mx-auto max-w-xl">
      {/* REMOVED: <Toaster position="top-right" /> - Moved to UploadPage to avoid conflicts */}
      <div
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        role="button"
        tabIndex={0}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed p-10 transition ${
          dragActive ? "border-teal-400 bg-teal-50" : "border-gray-300 hover:border-teal-400"
        } ${uploading ? "opacity-50 cursor-not-allowed" : ""}`}
        onClick={() => !uploading && inputRef.current?.click()}
        onKeyDown={(e) => !uploading && e.key === "Enter" && inputRef.current?.click()}
        aria-label="File upload drop zone"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => onFiles(e.target.files)}
          disabled={uploading}
        />
        <div className="text-center">
          {uploading ? (
            <div className="space-y-2">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-500 mx-auto"></div>
              <p className="text-gray-600">Uploading... {progress}%</p>
            </div>
          ) : (
            <>
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              <p className="text-balance text-lg font-medium text-gray-800">
                {dragActive ? "Drop the image here" : "Drag & drop your image"}
              </p>
              <p className="text-sm text-gray-600 mt-1">or click to browse</p>
              <p className="text-xs text-gray-500 mt-2">JPG, PNG, WebP, or GIF up to 5MB</p>
            </>
          )}
        </div>
      </div>

      {/* Selected file info */}
      {file && !uploading && (
        <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-blue-800">Selected file:</p>
              <p className="text-sm text-blue-600">{file.name}</p>
              <p className="text-xs text-blue-500">Size: {(file.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
            <button
              onClick={resetFile}
              className="text-blue-500 hover:text-blue-700 transition-colors"
              aria-label="Remove file"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      {/* Upload progress */}
      {uploading && (
        <div className="mt-4 p-4 bg-gray-50 rounded-lg border border-gray-200">
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-medium text-gray-700">Uploading...</span>
            <span className="text-gray-600">{progress}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className="bg-teal-500 h-2 rounded-full transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* Upload button */}
      <div className="mt-6 flex justify-center">
        <button
          onClick={upload}
          disabled={uploading || !file}
          className="rounded-md bg-gradient-to-r from-blue-600 to-teal-500 px-6 py-3 text-white font-medium shadow transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100"
        >
          {uploading ? (
            <span className="flex items-center gap-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              Uploading...
            </span>
          ) : (
            "Upload Image"
          )}
        </button>
      </div>
    </div>
  )
}