// lib/aws.ts
import {
  S3Client,
  PutObjectCommand,
  ListObjectsV2Command,
  HeadBucketCommand,
  CreateBucketCommand,
  PutBucketCorsCommand,
  GetObjectCommand,
  type GetObjectCommandOutput,
  type ListObjectsV2CommandOutput,
} from "@aws-sdk/client-s3"
import {
  DynamoDBClient,
  CreateTableCommand,
  DescribeTableCommand,
} from "@aws-sdk/client-dynamodb"
import {
  DynamoDBDocumentClient,
  PutCommand,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb"

// ---------------- AWS Environment ----------------
export function getAwsEnv() {
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"
  const bucket = process.env.S3_BUCKET_NAME
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY
  const table = process.env.DYNAMODB_TABLE

  if (!bucket || !accessKeyId || !secretAccessKey || !table)
    throw new Error("Missing AWS config: set AWS_REGION, S3_BUCKET_NAME, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, DYNAMODB_TABLE")

  return { region, bucket, accessKeyId, secretAccessKey, table }
}

// ---------------- Clients ----------------
export const s3Client = () => {
  const env = getAwsEnv()
  return new S3Client({
    region: env.region,
    credentials: { accessKeyId: env.accessKeyId, secretAccessKey: env.secretAccessKey },
  })
}

export const dynamoClient = () => {
  const env = getAwsEnv()
  const client = new DynamoDBClient({
    region: env.region,
    credentials: { accessKeyId: env.accessKeyId, secretAccessKey: env.secretAccessKey },
  })
  return DynamoDBDocumentClient.from(client)
}

// ---------------- Metadata ----------------
export interface ImageMetadata {
  imageId: string
  key: string
  thumbKey?: string
  size: number
  lastModified: string
}

// ---------------- DynamoDB Table ----------------
export async function ensureTable() {
  const env = getAwsEnv()
  const client = new DynamoDBClient({
    region: env.region,
    credentials: { accessKeyId: env.accessKeyId, secretAccessKey: env.secretAccessKey },
  })

  try {
    await client.send(new DescribeTableCommand({ TableName: env.table }))
  } catch (err: any) {
    if (err.name === "ResourceNotFoundException") {
      console.log(`[DynamoDB] Table ${env.table} not found. Creating...`)
      await client.send(
        new CreateTableCommand({
          TableName: env.table,
          AttributeDefinitions: [{ AttributeName: "imageId", AttributeType: "S" }],
          KeySchema: [{ AttributeName: "imageId", KeyType: "HASH" }],
          BillingMode: "PAY_PER_REQUEST",
        })
      )
      console.log(`[DynamoDB] Table ${env.table} created.`)

      // Wait until table is ACTIVE
      let active = false
      while (!active) {
        const res = await client.send(new DescribeTableCommand({ TableName: env.table }))
        if (res.Table?.TableStatus === "ACTIVE") active = true
        else await new Promise((r) => setTimeout(r, 1000))
      }
    } else throw err
  }
}

// ---------------- Save & List ----------------
export async function saveMetadataToDB(item: ImageMetadata) {
  const client = dynamoClient()
  await ensureTable()
  const env = getAwsEnv()
  await client.send(new PutCommand({ TableName: env.table, Item: item }))
}

export async function listImagesFromDB(): Promise<ImageMetadata[]> {
  await ensureTable()
  const client = dynamoClient()
  const env = getAwsEnv()
  const res = await client.send(new ScanCommand({ TableName: env.table }))
  return Array.isArray(res.Items) ? (res.Items as ImageMetadata[]) : []
}

// ---------------- S3 ----------------
export async function uploadBufferToS3(
  key: string,
  data: ArrayBuffer | Uint8Array,
  contentType: string
) {
  const client = s3Client()
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)
  const env = getAwsEnv()

  await ensureBucket() // ensure bucket exists

  await client.send(
    new PutObjectCommand({
      Bucket: env.bucket,
      Key: key,
      Body: bytes,
      ContentType: contentType,
      ACL: "private",
    })
  )
}

export async function getImageFromS3(key: string) {
  const client = s3Client()
  const env = getAwsEnv()
  const command = new GetObjectCommand({ Bucket: env.bucket, Key: key })
  const res: GetObjectCommandOutput = await client.send(command)

  if (!res.Body) throw new Error("S3 returned empty body")
  const body = (await res.Body.transformToByteArray()) as Uint8Array
  const contentType = res.ContentType || "application/octet-stream"

  return { body, contentType }
}

// ---------------- Ensure Bucket ----------------
export async function ensureBucket() {
  const env = getAwsEnv()
  const client = s3Client()

  try {
    await client.send(new HeadBucketCommand({ Bucket: env.bucket }))
    console.log(`[S3] Bucket ${env.bucket} exists.`)
  } catch (err: any) {
    const status = err.$metadata?.httpStatusCode
    if (status === 404) {
      console.log(`[S3] Bucket ${env.bucket} not found. Creating...`)
      await client.send(
        new CreateBucketCommand({
          Bucket: env.bucket,
          ...(env.region !== "us-east-1" && { CreateBucketConfiguration: { LocationConstraint: env.region as any } }),
        })
      )
      await client.send(
        new PutBucketCorsCommand({
          Bucket: env.bucket,
          CORSConfiguration: {
            CORSRules: [
              { AllowedOrigins: ["*"], AllowedMethods: ["GET", "HEAD"], AllowedHeaders: ["*"], MaxAgeSeconds: 300 },
            ],
          },
        })
      )
      console.log(`[S3] Bucket ${env.bucket} created and CORS applied.`)
    } else if (status === 403) {
      console.error(`[S3] Access denied. Make sure IAM user has s3:ListBucket, s3:CreateBucket, s3:PutObject permissions for bucket ${env.bucket}`)
      throw new Error("AccessDenied: Cannot check or create S3 bucket")
    } else {
      throw err
    }
  }
}

// ---------------- Sync S3 → DynamoDB ----------------
export async function syncS3toDynamo() {
  const client = s3Client()
  const env = getAwsEnv()
  let continuation: string | undefined = undefined

  do {
    const res: ListObjectsV2CommandOutput = await client.send(
      new ListObjectsV2Command({ Bucket: env.bucket, MaxKeys: 1000, ContinuationToken: continuation })
    )
    continuation = res.NextContinuationToken

    for (const obj of res.Contents || []) {
      if (!obj.Key || obj.Key.endsWith("/") || obj.Key.startsWith("thumbs/")) continue

      await saveMetadataToDB({
        imageId: obj.ETag?.replace(/"/g, "") || obj.Key,
        key: obj.Key,
        size: obj.Size || 0,
        lastModified: obj.LastModified?.toISOString() || new Date().toISOString(),
      })
    }
  } while (continuation)

  console.log("[sync] S3 → DynamoDB sync completed")
}
