// import "server-only" // Uncomment if using Next.js server components
import { AwsClient } from "aws4fetch"

type AwsEnv = {
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

function getAwsEnv(): AwsEnv {
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"
  const bucket = process.env.S3_BUCKET_NAME || ""
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID || ""
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || ""
  if (!bucket || !accessKeyId || !secretAccessKey) {
    throw new Error("Missing AWS config: set S3_BUCKET_NAME, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY.")
  }
  return { region, bucket, accessKeyId, secretAccessKey }
}

function bucketHost(bucket: string, region: string) {
  return region === "us-east-1" ? `${bucket}.s3.amazonaws.com` : `${bucket}.s3.${region}.amazonaws.com`
}

function rootHost(region: string) {
  return `s3.${region}.amazonaws.com`
}

function awsClient(env: AwsEnv) {
  return new AwsClient({
    region: env.region,
    service: "s3",
    accessKeyId: env.accessKeyId,
    secretAccessKey: env.secretAccessKey,
  })
}

function encodeKey(key: string) {
  return key.split("/").map(encodeURIComponent).join("/")
}

// Retry fetch with exponential backoff
async function retryFetch(
  client: AwsClient,
  url: string,
  options: RequestInit,
  maxRetries = 3,
  baseDelay = 1000
): Promise<Response> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[S3] Attempt ${attempt + 1}/${maxRetries + 1} for ${options.method} ${url}`)
      // Handle Uint8Array body by converting to a new Uint8Array if needed
      let fetchOptions: RequestInit = { ...options }
      if (options.body instanceof Uint8Array) {
        fetchOptions.body = options.body
      }
      const response = await client.fetch(url, fetchOptions)
      return response
    } catch (error) {
      lastError = error as Error
      console.log(`[S3] Attempt ${attempt + 1} failed:`, error)

      if (attempt === maxRetries) break

      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000
      console.log(`[S3] Retrying in ${Math.round(delay)}ms...`)
      await new Promise(resolve => setTimeout(resolve, delay))
    }
  }

  throw lastError || new Error("All retry attempts failed")
}

export async function ensureBucket(): Promise<void> {
  const env = getAwsEnv()
  const c = awsClient(env)
  const headUrl = `https://${bucketHost(env.bucket, env.region)}/`

  try {
    const head = await retryFetch(c, headUrl, { method: "HEAD" })
    if (head.ok) return

    if (head.status === 404) {
      console.log(`[S3] Bucket ${env.bucket} not found, creating...`)

      const createUrl = `https://${rootHost(env.region)}/${env.bucket}`
      const needsLocation = env.region !== "us-east-1"
      const body = needsLocation
        ? `<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${env.region}</LocationConstraint></CreateBucketConfiguration>`
        : undefined

      const create = await retryFetch(c, createUrl, {
        method: "PUT",
        headers: body ? { "Content-Type": "application/xml" } : {},
        body,
      })

      if (!create.ok && create.status !== 409) {
        const txt = await create.text().catch(() => "")
        throw new Error(`CreateBucket failed: ${create.status} ${txt}`)
      }

      console.log(`[S3] Bucket ${env.bucket} created successfully`)

      const corsUrl = `https://${bucketHost(env.bucket, env.region)}/?cors`
      const corsBody = `
        <CORSConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
          <CORSRule>
            <AllowedOrigin>*</AllowedOrigin>
            <AllowedMethod>GET</AllowedMethod>
            <AllowedMethod>HEAD</AllowedMethod>
            <AllowedHeader>*</AllowedHeader>
            <MaxAgeSeconds>300</MaxAgeSeconds>
          </CORSRule>
        </CORSConfiguration>
      `.trim()

      await retryFetch(c, corsUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/xml" },
        body: corsBody,
      })

      return
    }

    if (head.status === 403) {
      throw new Error(
        "AccessDenied on HeadBucket. The bucket name may be owned by another account or your IAM lacks s3:HeadBucket."
      )
    }

    const txt = await head.text().catch(() => "")
    throw new Error(`HeadBucket failed: ${head.status} ${txt}`)
  } catch (error) {
    console.error("[S3] ensureBucket error:", error)
    throw error
  }
}

export type GalleryItem = {
  key: string
  size: number
  lastModified: string
}

export async function listImages(prefix = "uploads/"): Promise<GalleryItem[]> {
  const env = getAwsEnv()
  const c = awsClient(env)

  const url = new URL(`https://${bucketHost(env.bucket, env.region)}/`)
  url.searchParams.set("list-type", "2")
  url.searchParams.set("prefix", prefix)
  url.searchParams.set("max-keys", "1000")

  try {
    const res = await retryFetch(c, url.toString(), {
      method: "GET",
      headers: { Accept: "application/xml" },
    })

    if (!res.ok) {
      const txt = await res.text().catch(() => "")
      throw new Error(`ListObjectsV2 failed: ${res.status} ${txt}`)
    }

    const xml = await res.text()
    const contents = Array.from(xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)).map((m) => m[1])
    const items: GalleryItem[] = contents
      .map((block) => {
        const key = /<Key>([\s\S]*?)<\/Key>/.exec(block)?.[1] || ""
        const sizeStr = /<Size>(\d+)<\/Size>/.exec(block)?.[1] || "0"
        const lm = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(block)?.[1] || ""
        return { key, size: Number(sizeStr), lastModified: lm }
      })
      .filter((i) => i.key && !i.key.endsWith("/"))
      .sort((a, b) => (a.lastModified < b.lastModified ? 1 : -1))

    return items
  } catch (error) {
    console.error("[S3] listImages error:", error)
    throw error
  }
}

export async function uploadBufferToS3(
  key: string,
  data: ArrayBuffer | Uint8Array,
  contentType: string
) {
  const env = getAwsEnv()
  const c = awsClient(env)
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)

  const putUrl = `https://${bucketHost(env.bucket, env.region)}/${encodeKey(key)}`

  console.log(`[S3] Uploading ${key} (${bytes.length} bytes, ${contentType})`)

  try {
    const put = await retryFetch(
      c,
      putUrl,
      {
        method: "PUT",
        headers: {
          "Content-Type": contentType || "application/octet-stream",
          "Content-Length": bytes.length.toString(),
          "x-amz-acl": "private", // optional, depends on bucket policy
        },
        body: Buffer.from(bytes),
      },
      3,     // retries
      1000   // base delay
    )

    if (!put.ok) {
      const txt = await put.text().catch(() => "")
      throw new Error(`PutObject failed: ${put.status} ${txt}`)
    }

    console.log(`[S3] Upload successful: ${key}`)
  } catch (error) {
    console.error(`[S3] Upload failed for ${key}:`, error)
    throw error
  }
}


export async function getSignedImageUrl(key: string) {
  const rel = `/api/image?key=${encodeURIComponent(key)}`
  return process.env.NEXT_PUBLIC_BASE_URL ? `${process.env.NEXT_PUBLIC_BASE_URL}${rel}` : rel
}