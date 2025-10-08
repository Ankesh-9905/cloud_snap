export type ImageMetadata = {
  imageId: string
  key: string
  thumbKey: string
  size: number
  lastModified: string
}

export type GalleryItem = {
  imageId: string
  key: string
  thumbKey: string
  size: number
  lastModified: string
  url: string
}

export type GalleryResponse = {
  items: GalleryItem[]
  nextToken?: string
}

export type UploadResponse = {
  imageId: string
  key: string
  thumbKey: string
  size: number
  lastModified: string
  url: string
}

export type UploadRequest = {
  file: File
}

export type ErrorResponse = {
  error: string
  details?: string
}