import "server-only"
import { AwsClient } from "aws4fetch"

type AwsEnv = {
  region: string
  bucket: string
  accessKeyId: string
  secretAccessKey: string
}

function resolveAwsEnv(): AwsEnv {
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"
  const bucket = process.env.S3_BUCKET_NAME || ""
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID || ""
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || ""
  return { region, bucket, accessKeyId, secretAccessKey }
}

function getS3Base(bucket: string, region: string) {
  return `https://${bucket}.s3.${region}.amazonaws.com`
}

function getAwsClient() {
  const { accessKeyId, secretAccessKey, region } = resolveAwsEnv()
  if (!accessKeyId || !secretAccessKey) {
    throw new Error("Missing AWS credentials. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.")
  }
  return new AwsClient({
    accessKeyId,
    secretAccessKey,
    region,
    service: "s3",
  })
}

// Ensure bucket exists; create if missing (handles us-east-1 vs regional creation)
export async function ensureBucket(): Promise<{ created: boolean; bucket: string; region: string }> {
  const { bucket, region } = resolveAwsEnv()
  if (!bucket) return { created: false, bucket: "", region }

  const aws = getAwsClient()
  const globalUrl = `https://s3.${region}.amazonaws.com/${bucket}`
  const head = await aws.fetch(globalUrl, { method: "HEAD" })

  if (head.ok) return { created: false, bucket, region }

  if (head.status !== 404) {
    const t = await head.text().catch(() => "")
    throw new Error(`[ensureBucket] head ${head.status}: ${t}`)
  }

  const isUsEast1 = region === "us-east-1"
  const body = isUsEast1
    ? undefined
    : `<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${region}</LocationConstraint></CreateBucketConfiguration>`

  const put = await aws.fetch(globalUrl, {
    method: "PUT",
    headers: {
      "Content-Type": isUsEast1 ? "application/octet-stream" : "application/xml",
    },
    body,
  })
  if (!put.ok) {
    const t = await put.text().catch(() => "")
    throw new Error(`[ensureBucket] create ${put.status}: ${t}`)
  }
  return { created: true, bucket, region }
}

export async function uploadObject(key: string, blob: Blob, contentType?: string) {
  const { bucket, region } = resolveAwsEnv()
  if (!bucket) throw new Error("S3 bucket not configured (S3_BUCKET_NAME).")
  await ensureBucket()

  const aws = getAwsClient()
  const url = `${getS3Base(bucket, region)}/${encodeURIComponent(key)}`
  const res = await aws.fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": contentType || "application/octet-stream",
      "x-amz-acl": "private",
    },
    body: blob,
  })
  if (!res.ok) {
    const t = await res.text().catch(() => "")
    throw new Error(`[uploadObject] ${res.status}: ${t}`)
  }
}

export type ListedObject = {
  key: string
  size: number
  lastModified?: string
  url: string
}

export async function presignGetUrl(key: string, expiresSeconds = 900): Promise<string> {
  const { bucket, region } = resolveAwsEnv()
  if (!bucket) throw new Error("S3 bucket not configured (S3_BUCKET_NAME).")
  const aws = getAwsClient()
  const url = `${getS3Base(bucket, region)}/${encodeURIComponent(key)}`
  // signQuery via aws4fetch
  // @ts-expect-error signQuery is supported via aws options
  const signed = await aws.sign(url, { method: "GET", aws: { signQuery: true } })
  const u = new URL(signed)
  u.searchParams.set("X-Amz-Expires", String(expiresSeconds))
  return u.toString()
}

export async function listObjects(limit = 60): Promise<{ items: ListedObject[] }> {
  const { bucket, region } = resolveAwsEnv()
  if (!bucket) return { items: [] }
  await ensureBucket()

  const aws = getAwsClient()
  const u = new URL(`${getS3Base(bucket, region)}/`)
  u.searchParams.set("list-type", "2")
  u.searchParams.set("max-keys", String(limit))

  const res = await aws.fetch(u, { method: "GET" })
  if (!res.ok) {
    const t = await res.text().catch(() => "")
    throw new Error(`[listObjects] ${res.status}: ${t}`)
  }
  const xml = await res.text()

  const items: ListedObject[] = []
  const chunks = xml.split("<Contents>").slice(1)
  for (const c of chunks) {
    const key = (c.match(/<Key>(.*?)<\/Key>/) || [])[1]
    if (!key) continue
    const sizeStr = (c.match(/<Size>(.*?)<\/Size>/) || [])[1] || "0"
    const last = (c.match(/<LastModified>(.*?)<\/LastModified>/) || [])[1]
    const size = Number(sizeStr) || 0
    const url = await presignGetUrl(key)
    items.push({ key, size, lastModified: last, url })
  }
  return { items }
}
