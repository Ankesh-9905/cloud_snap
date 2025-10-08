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
import { DynamoDBClient } from "@aws-sdk/client-dynamodb"
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb"

// AWS Environment
export function getAwsEnv() {
  const region = process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "us-east-1"
  const bucket = process.env.S3_BUCKET_NAME
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY
  const table = process.env.DYNAMODB_TABLE

  if (!bucket || !accessKeyId || !secretAccessKey || !table)
    throw new Error("Missing AWS config")

  return { region, bucket, accessKeyId, secretAccessKey, table }
}

// Clients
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

// Upload image to S3
export async function uploadBufferToS3(
  key: string,
  data: ArrayBuffer | Uint8Array,
  contentType: string
) {
  const client = s3Client()
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data)

  await client.send(
    new PutObjectCommand({
      Bucket: getAwsEnv().bucket,
      Key: key,
      Body: bytes,
      ContentType: contentType,
      ACL: "private",
    })
  )
}

// Define the metadata type
export interface ImageMetadata {
  imageId: string
  key: string
  thumbKey?: string
  size: number
  lastModified: string
}

// Save metadata to DynamoDB (with optional thumbnail)
export async function saveMetadataToDB(item: ImageMetadata) {
  const env = getAwsEnv()
  const client = dynamoClient()
  await client.send(
    new PutCommand({
      TableName: env.table,
      Item: item,
    })
  )
}

// List images from DynamoDB
export async function listImagesFromDB(): Promise<ImageMetadata[]> {
  const env = getAwsEnv()
  const client = dynamoClient()
  const res = await client.send(new ScanCommand({ TableName: env.table }))
  return (res.Items || []) as ImageMetadata[]
}

// Get image from S3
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

// Ensure bucket exists
export async function ensureBucket() {
  const env = getAwsEnv()
  const client = s3Client()
  try {
    await client.send(new HeadBucketCommand({ Bucket: env.bucket }))
    console.log(`[S3] Bucket ${env.bucket} exists.`)
  } catch (err: any) {
    if (err.$metadata?.httpStatusCode === 404) {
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
    } else throw err
  }
}

// Sync S3 → DynamoDB (originals only)
export async function syncS3toDynamo() {
  const client = s3Client()
  const env = getAwsEnv()
  let continuation: string | undefined = undefined

  do {
    // Fixed: Added explicit type annotation for res
    const res: ListObjectsV2CommandOutput = await client.send(
      new ListObjectsV2Command({ 
        Bucket: env.bucket, 
        MaxKeys: 1000, 
        ContinuationToken: continuation 
      })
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