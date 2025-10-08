"use client"

import { useState } from "react"
import { UploadForm } from "@/components/upload-form"
import { Toaster } from "react-hot-toast"

export default function UploadPage() {
  const [showSuccess, setShowSuccess] = useState(false)
  const [uploadedImage, setUploadedImage] = useState<{ imageId: string; key: string } | null>(null)

  const handleUploadSuccess = (data: { imageId: string; key: string }) => {
    setUploadedImage(data)
    setShowSuccess(true)
    
    // Auto hide after 5 seconds
    setTimeout(() => {
      setShowSuccess(false)
    }, 5000)
  }

  return (
    <main>
      {/* Success Popup */}
      {showSuccess && (
        <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-right duration-300">
          <div className="bg-green-500 text-white px-6 py-4 rounded-lg shadow-lg border border-green-400 max-w-sm">
            <div className="flex items-center gap-3">
              <div className="flex-shrink-0">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">Upload Successful!</h3>
                <p className="text-sm text-green-100 mt-1">
                  Image uploaded successfully with ID: {uploadedImage?.imageId?.slice(0, 8)}...
                </p>
              </div>
              <button
                onClick={() => setShowSuccess(false)}
                className="flex-shrink-0 text-green-200 hover:text-white transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toaster for error messages only - moved from UploadForm */}
      <Toaster position="top-right" />

      <section className="mx-auto max-w-5xl px-4 py-10 text-center">
        <h1 className="text-pretty text-3xl font-semibold leading-tight text-white md:text-4xl">
          <span className="bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
            Upload Your Images
          </span>
        </h1>
        <p className="mt-2 text-sm text-gray-400">Drag and drop your images or click to browse. Max 5MB per file.</p>

        <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-white/10 bg-[#0b0f19] p-6 shadow">
          <UploadForm onUploadSuccess={handleUploadSuccess} />
        </div>
      </section>
    </main>
  )
}