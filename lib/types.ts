export type GalleryItem = {
  key: string
  url: string
  size?: number
  lastModified?: string
}

export type GalleryResponse = {
  items: GalleryItem[]
  nextToken?: string
}

export type UploadResponse = {
  key: string
  url: string
}
