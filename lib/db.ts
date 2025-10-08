import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, ScanCommand } from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({ region: process.env.AWS_REGION });
const docClient = DynamoDBDocumentClient.from(client);

export async function addImageMetadata(item: { key: string; filename: string; size: number; lastModified: string }) {
  await docClient.send(new PutCommand({ TableName: process.env.DYNAMO_TABLE_NAME!, Item: item }));
}

export async function listImageMetadata() {
  const res = await docClient.send(new ScanCommand({ TableName: process.env.DYNAMO_TABLE_NAME! }));
  return res.Items || [];
}
