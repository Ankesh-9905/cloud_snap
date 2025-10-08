"use client"

import { useEffect, useState } from "react"

type ImageItem = { 
  imageId: string; 
  key: string;
  thumbKey?: string;
  size?: number;
  lastModified?: string;
}

export default function GalleryPage() {
  const [images, setImages] = useState<ImageItem[]>([])

  useEffect(() => {
    async function fetchGallery() {
      try {
        const res = await fetch("/api/gallery")
        const data = await res.json()
        console.log("Gallery data:", data) // Debug log
        setImages(data || [])
      } catch (err) {
        console.error("Failed to load gallery.", err)
      }
    }

    fetchGallery()
  }, [])

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6 text-center">Cloud Snap</h1>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {images.map((img) => (
          <div key={img.imageId} className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden">
            {/* Image */}
            <div className="aspect-square bg-gray-100 flex items-center justify-center overflow-hidden">
              <img
                src={`/api/image?key=${encodeURIComponent(img.thumbKey || img.key)}`}
                alt={img.imageId}
                className="w-full h-full object-cover"
                loading="lazy"
                onError={(e) => {
                  // Fallback to original if thumbnail fails
                  if (img.thumbKey && img.thumbKey !== img.key) {
                    e.currentTarget.src = `/api/image?key=${encodeURIComponent(img.key)}`
                  }
                }}
              />
            </div>
            
            {/* Metadata - Now visible below each image */}
            <div className="p-3 space-y-2 bg-gray-50 border-t border-gray-200">
              <div className="text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-gray-600 font-medium">ID:</span>
                  <span className="text-gray-800 font-mono truncate" title={img.imageId}>
                    {img.imageId?.slice(0, 8)}...
                  </span>
                </div>
                
                {img.size && (
                  <div className="flex justify-between">
                    <span className="text-gray-600 font-medium">Size:</span>
                    <span className="text-green-600 font-medium">
                      {(img.size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                )}
                
                {img.lastModified && (
                  <>
                    <div className="flex justify-between">
                      <span className="text-gray-600 font-medium">Date:</span>
                      <span className="text-gray-800">
                        {new Date(img.lastModified).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600 font-medium">Time:</span>
                      <span className="text-gray-800">
                        {new Date(img.lastModified).toLocaleTimeString()}
                      </span>
                    </div>
                  </>
                )}
                
                {img.thumbKey && img.thumbKey !== img.key && (
                  <div className="text-center mt-1">
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">
                      ✓ Thumbnail
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {images.length === 0 && (
        <div className="text-center text-gray-500 py-12">
          <p className="text-xl mb-2">No images found</p>
          <p>Upload some images to see them here.</p>
        </div>
      )}
    </div>
  )
}