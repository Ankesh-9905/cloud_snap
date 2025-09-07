import "server-only"
import { SignatureV4 } from "@aws-sdk/signature-v4"
import { Sha256 } from "@aws-crypto/sha256-js"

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
    throw new Error(
      "Missing AWS configuration. Ensure S3_BUCKET_NAME, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY are set.",
    )
  }
  return { region, bucket, accessKeyId, secretAccessKey }
}

function s3Endpoint(bucket?: string, region?: string) {
  const r = region || "us-east-1"
  // Virtual-hosted style; avoid dots in bucket names to prevent TLS issues.
  return bucket ? `https://${bucket}.s3.${r}.amazonaws.com` : `https://s3.${r}.amazonaws.com`
}

function getSigner(region: string, accessKeyId: string, secretAccessKey: string) {
  return new SignatureV4({
    service: "s3",
    region,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
    sha256: Sha256,
  })
}

async function signedFetch(
  input: RequestInfo,
  init: RequestInit & { region: string; accessKeyId: string; secretAccessKey: string },
) {
  const url = typeof input === "string" ? input : (input as Request).url
  const req = new Request(url, init)
  const signer = getSigner(init.region, init.accessKeyId, init.secretAccessKey)
  const signed = await signer.sign({
    method: req.method,
    headers: Object.fromEntries(req.headers.entries()),
    body: req.body || undefined,
    protocol: new URL(url).protocol.replace(":", ""),
    path: new URL(url).pathname + (new URL(url).search || ""),
    hostname: new URL(url).hostname,
  } as any)
  return fetch(url, {
    ...init,
    headers: signed.headers as Record<string, string>,
  })
}

export async function ensureBucket(): Promise<void> {
  const { region, bucket, accessKeyId, secretAccessKey } = getAwsEnv()
  const headUrl = s3Endpoint(bucket, region) + "/"
  // Try HeadBucket
  const headRes = await signedFetch(headUrl, {
    method: "HEAD",
    headers: {},
    region,
    accessKeyId,
    secretAccessKey,
  })

  if (headRes.ok) return

  if (headRes.status === 404) {
    // Create bucket
    const createUrl = s3Endpoint(undefined, region) + `/${bucket}`
    const needsLocation = region !== "us-east-1"
    const body = needsLocation
      ? `<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${region}</LocationConstraint></CreateBucketConfiguration>`
      : undefined

    const createRes = await signedFetch(createUrl, {
      method: "PUT",
      headers: body ? { "Content-Type": "application/xml" } : {},
      body: body ? (new TextEncoder().encode(body) as any) : undefined,
      region,
      accessKeyId,
      secretAccessKey,
    })
    if (!createRes.ok && createRes.status !== 409) {
      const txt = await createRes.text().catch(() => "")
      throw new Error(`CreateBucket failed: ${createRes.status} ${txt}`)
    }

    // Optional: set simple CORS to allow reads (GET/HEAD)
    const corsUrl = s3Endpoint(bucket, region) + "/?cors"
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
    await signedFetch(corsUrl, {
      method: "PUT",
      headers: { "Content-Type": "application/xml" },
      body: new TextEncoder().encode(corsBody) as any,
      region,
      accessKeyId,
      secretAccessKey,
    })
    return
  }

  if (headRes.status === 403) {
    throw new Error(
      "AccessDenied for HeadBucket. The bucket name may already be taken by another account or your IAM policy lacks s3:HeadBucket.",
    )
  }

  const txt = await headRes.text().catch(() => "")
  throw new Error(`HeadBucket failed: ${headRes.status} ${txt}`)
}

export type GalleryItem = {
  key: string
  size: number
  lastModified: string
}

export async function listImages(prefix = "uploads/"): Promise<GalleryItem[]> {
  const { region, bucket, accessKeyId, secretAccessKey } = getAwsEnv()

  const url = new URL(s3Endpoint(bucket, region))
  url.searchParams.set("list-type", "2")
  url.searchParams.set("prefix", prefix)
  url.searchParams.set("max-keys", "100")

  const res = await signedFetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/xml" },
    region,
    accessKeyId,
    secretAccessKey,
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    throw new Error(`ListObjectsV2 failed: ${res.status} ${txt}`)
  }

  const xml = await res.text()
  // Lightweight XML parsing
  const contents = Array.from(xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)).map((m) => m[1])
  const items: GalleryItem[] = contents
    .map((block) => {
      const k = /<Key>([\s\S]*?)<\/Key>/.exec(block)?.[1] || ""
      const s = /<Size>(\d+)<\/Size>/.exec(block)?.[1] || "0"
      const lm = /<LastModified>([\s\S]*?)<\/LastModified>/.exec(block)?.[1] || ""
      return { key: k, size: Number(s), lastModified: lm }
    })
    .filter((i) => i.key && !i.key.endsWith("/"))
    .sort((a, b) => (a.lastModified < b.lastModified ? 1 : -1))

  return items
}

export async function uploadObject(key: string, bytes: Uint8Array, contentType: string) {
  const { region, bucket, accessKeyId, secretAccessKey } = getAwsEnv()
  const putUrl = `${s3Endpoint(bucket, region)}/${encodeURIComponent(key)}`
  const res = await signedFetch(putUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType || "application/octet-stream",
      "x-amz-acl": "private",
    },
    body: bytes as any,
    region,
    accessKeyId,
    secretAccessKey,
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => "")
    throw new Error(`PutObject failed: ${res.status} ${txt}`)
  }
}

export async function getObject(key: string) {
  const { region, bucket, accessKeyId, secretAccessKey } = getAwsEnv()
  const getUrl = `${s3Endpoint(bucket, region)}/${encodeURIComponent(key)}`
  const res = await signedFetch(getUrl, {
    method: "GET",
    headers: {},
    region,
    accessKeyId,
    secretAccessKey,
  })
  return res
}
