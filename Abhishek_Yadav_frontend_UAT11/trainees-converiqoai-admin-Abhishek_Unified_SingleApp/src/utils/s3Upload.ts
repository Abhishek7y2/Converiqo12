// Fix for missing aws-sdk types
// If you see type errors, run: npm install --save-dev @types/aws-sdk
import AWS from 'aws-sdk';
import fs from 'fs';

// Configure AWS
// AWS.config is always defined in aws-sdk, but TypeScript types may not reflect this
// Using type assertion to bypass TypeScript's strict checking
const awsConfig = AWS.config as { update: (config: { region: string; accessKeyId?: string; secretAccessKey?: string }) => void };
awsConfig.update({
  region: process.env.NEXT_PUBLIC_S3_REGION || (() => { throw new Error('NEXT_PUBLIC_S3_REGION must be set'); })(),
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
});

const s3 = new AWS.S3();

export const uploadToS3 = async (
  file: File | Buffer,
  fileName: string,
  contentType: string
): Promise<string> => {
  const bucket = process.env.NEXT_PUBLIC_S3_BUCKET_NAME;
  if (!bucket) {
    throw new Error('NEXT_PUBLIC_S3_BUCKET_NAME must be set in environment variables');
  }
  const params = {
    Bucket: bucket,
    Key: `logos/${fileName}`,
    Body: file,
    ContentType: contentType,
  };

  try {
    const result = await (s3.upload(params) as unknown as { promise: () => Promise<{ Location: string }> }).promise();
    return result.Location;
  } catch (error) {
    console.error('Error uploading to S3:', error);
    throw error;
  }
};

export const uploadImageFromPath = async (
  filePath: string,
  fileName: string
): Promise<string> => {
  const fileBuffer = fs.readFileSync(filePath);
  return uploadToS3(fileBuffer, fileName, 'image/png');
}; 