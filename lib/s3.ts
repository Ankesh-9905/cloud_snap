import { AwsClient } from "aws4fetch";

export type GalleryItem = {
  key: string;
  size: number;
  lastModified: string;
};

function getAwsEnv() {
  const region = process.env.AWS_REGION || "us-east-1";
  const bucket = process.env.S3_BUCKET_NAME || "";
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY || "";
  if (!bucket || !accessKeyId || !secretAccessKey)
    throw new Error("Missing AWS config: set S3_BUCKET_NAME, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY.");
  return { region, bucket, accessKeyId, secretAccessKey };
}

function bucketHost(bucket: string, region: string) {
  return region === "us-east-1" ? `${bucket}.s3.amazonaws.com` : `${bucket}.s3.${region}.amazonaws.com`;
}

function awsClient(env: ReturnType<typeof getAwsEnv>) {
  return new AwsClient({ region: env.region, service: "s3", accessKeyId: env.accessKeyId, secretAccessKey: env.secretAccessKey });
}

function encodeKey(key: string) {
  return key.split("/").map(encodeURIComponent).join("/");
}

async function retryFetch(client: AwsClient, url: string, options: RequestInit, maxRetries = 3, baseDelay = 1000): Promise<Response> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.fetch(url, options);
      return response;
    } catch (err) {
      lastError = err as Error;
      if (attempt === maxRetries) break;
      const delay = baseDelay * Math.pow(2, attempt) + Math.random() * 1000;
      await new Promise(r => setTimeout(r, delay));
    }
  }
  throw lastError || new Error("All retry attempts failed");
}

export async function ensureBucket(): Promise<void> {
  const env = getAwsEnv();
  const client = awsClient(env);
  const headUrl = `https://${bucketHost(env.bucket, env.region)}/`;

  try {
    const head = await retryFetch(client, headUrl, { method: "HEAD" });
    if (head.ok) return;

    if (head.status === 404) {
      const createUrl = `https://${env.region === "us-east-1" ? "s3.amazonaws.com" : `s3.${env.region}.amazonaws.com`}/${env.bucket}`;
      const body = env.region !== "us-east-1" ? `<CreateBucketConfiguration xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><LocationConstraint>${env.region}</LocationConstraint></CreateBucketConfiguration>` : undefined;
      const create = await retryFetch(client, createUrl, { method: "PUT", headers: body ? { "Content-Type": "application/xml" } : {}, body });
      if (!create.ok && create.status !== 409) throw new Error(`CreateBucket failed: ${create.status}`);
    }

    if (head.status === 403) throw new Error("AccessDenied: bucket may be owned by another account or IAM lacks s3:HeadBucket");
  } catch (err) {
    console.error("[S3] ensureBucket error:", err);
    throw err;
  }
}

export async function uploadBufferToS3(key: string, data: ArrayBuffer | Uint8Array, contentType: string) {
  const env = getAwsEnv();
  const client = awsClient(env);
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const putUrl = `https://${bucketHost(env.bucket, env.region)}/${encodeKey(key)}`;
  const put = await retryFetch(client, putUrl, {
    method: "PUT",
    headers: {
      "Content-Type": contentType || "application/octet-stream",
      "Content-Length": bytes.length.toString(),
      "x-amz-acl": "private",
    },
    body: Buffer.from(bytes),
  });
  if (!put.ok) throw new Error(`PutObject failed: ${put.status}`);
}

export async function getSignedImageUrl(key: string) {
  return `${process.env.NEXT_PUBLIC_BASE_URL ?? ""}/api/image?key=${encodeURIComponent(key)}`;
}
