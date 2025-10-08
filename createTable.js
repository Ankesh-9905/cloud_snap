require("dotenv").config();
const AWS = require("aws-sdk");

// Configure AWS with your credentials
AWS.config.update({
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  region: process.env.AWS_REGION,
});

// Create DynamoDB service object
const dynamodb = new AWS.DynamoDB();

const params = {
  TableName: process.env.DYNAMODB_TABLE,
  KeySchema: [
    { AttributeName: "imageId", KeyType: "HASH" } // Partition key
  ],
  AttributeDefinitions: [
    { AttributeName: "imageId", AttributeType: "S" } // S = String
  ],
  ProvisionedThroughput: {
    ReadCapacityUnits: 5,
    WriteCapacityUnits: 5,
  },
};

dynamodb.createTable(params, (err, data) => {
  if (err) {
    console.error("Error creating table:", JSON.stringify(err, null, 2));
  } else {
    console.log("Table created successfully:", JSON.stringify(data, null, 2));
  }
});
