"use client"

import { useEffect, useState } from "react"

type ImageItem = {
  imageId: string
  key: string
  thumbKey: string
  size: number
  lastModified: string
}

export default function GalleryPage() {
  const [images, setImages] = useState<ImageItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedImage, setSelectedImage] = useState<ImageItem | null>(null)

  useEffect(() => {
    async function fetchGallery() {
      try {
        setLoading(true)
        const res = await fetch("/api/gallery")
        const data = await res.json()
        
        // Filter out invalid entries and remove duplicates
        const validImages = data
          .filter((img: ImageItem) => img.key && img.key !== 'unknown' && img.key.startsWith('uploads/'))
          .filter((img: ImageItem, index: number, self: ImageItem[]) => 
            index === self.findIndex((t: ImageItem) => t.key === img.key)
          )
          .slice(0, 20)
        
        setImages(validImages)
      } catch (err) {
        console.error("Failed to load gallery:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchGallery()
  }, [])

  const openImage = (img: ImageItem) => {
    setSelectedImage(img)
  }

  const closeImage = () => {
    setSelectedImage(null)
  }

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-64">
        <div className="text-lg">Loading Cloud Snap...</div>
      </div>
    )
  }

  return (
    <div className="p-6">
      {/* Lightbox Modal */}
      {selectedImage && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-90 z-50 flex items-center justify-center p-4"
          onClick={closeImage}
        >
          <div className="relative max-w-4xl max-h-full">
            <button
              onClick={closeImage}
              className="absolute -top-12 right-0 text-white hover:text-gray-300 text-2xl z-10"
            >
              ✕
            </button>
            <img
              src={`/api/image?key=${encodeURIComponent(selectedImage.key)}`}
              alt={`Cloud Snap image ${selectedImage.imageId}`}
              className="max-w-full max-h-[90vh] object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()} // Prevent closing when clicking image
            />
            <div className="absolute bottom-4 left-4 right-4 bg-black bg-opacity-50 text-white p-3 rounded-lg">
              <div className="text-sm">
                <div><strong>ID:</strong> {selectedImage.imageId}</div>
                <div><strong>Size:</strong> {(selectedImage.size / 1024).toFixed(1)} KB</div>
                <div><strong>Uploaded:</strong> {new Date(selectedImage.lastModified).toLocaleString()}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <h1 className="text-3xl font-bold mb-6 text-center">Cloud Snap</h1>
      
      {images.length === 0 ? (
        <div className="text-center text-gray-500 py-12">
          <p className="text-xl mb-2">No valid images found</p>
          <p>Upload some new images to see them here.</p>
        </div>
      ) : (
        <>
          <div className="mb-4 text-sm text-gray-600">
            Showing {images.length} images (filtered from duplicates and invalid entries)
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {images.map((img) => (
              <div 
                key={`${img.imageId}-${img.key}`} 
                className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => openImage(img)}
              >
                {/* Image Container - Now Clickable */}
                <div className="aspect-square bg-gray-100 flex items-center justify-center overflow-hidden">
                  <img
                    src={`/api/image?key=${encodeURIComponent(img.thumbKey || img.key)}`}
                    alt={`Image ${img.imageId}`}
                    className="w-full h-full object-cover transition-transform hover:scale-105 duration-300"
                    loading="lazy"
                    onError={(e) => {
                      console.error(`Failed to load image: ${img.key}`)
                    }}
                  />
                </div>
                
                {/* Metadata */}
                <div className="p-4 space-y-3 bg-blue-50 border-t border-blue-200">
                  <div className="text-center font-semibold text-blue-800 text-sm mb-2">
                    📋 IMAGE METADATA
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="text-gray-600">ID:</div>
                    <div className="font-mono text-gray-800 truncate" title={img.imageId}>
                      {img.imageId.slice(0, 12)}...
                    </div>
                    
                    <div className="text-gray-600">Size:</div>
                    <div className="font-medium text-green-600">
                      {(img.size / 1024).toFixed(1)} KB
                    </div>
                    
                    <div className="text-gray-600">Uploaded:</div>
                    <div className="text-gray-800">
                      {new Date(img.lastModified).toLocaleDateString()}
                    </div>
                    
                    <div className="text-gray-600">Time:</div>
                    <div className="text-gray-800">
                      {new Date(img.lastModified).toLocaleTimeString()}
                    </div>
                  </div>
                  
                  <div className="flex justify-between items-center pt-2 border-t border-blue-200">
                    <span className="text-xs text-blue-600 font-medium">
                      {img.thumbKey && img.thumbKey !== img.key ? "✓ Thumbnail" : "Original"}
                    </span>
                    <span className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">
                      Click to view
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      
      {/* Debug Panel */}
      <div className="mt-8 p-4 bg-gray-100 rounded-lg">
        <details>
          <summary className="cursor-pointer font-semibold text-lg">Debug Information (Click to expand)</summary>
          <div className="mt-3 space-y-2">
            <p><strong>Total filtered images:</strong> {images.length}</p>
            <p><strong>Sample image data:</strong></p>
            <pre className="text-xs bg-white p-3 rounded overflow-auto max-h-60">
              {images.length > 0 ? JSON.stringify(images[0], null, 2) : 'No data'}
            </pre>
          </div>
        </details>
      </div>
    </div>
  )
}