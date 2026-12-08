import { Db, GridFSBucket, MongoClient } from 'mongodb';
import { env } from './env';

let clientPromise: Promise<MongoClient> | null = null;
let mongoClient: MongoClient | null = null;
let indexesEnsured = false;

export function getMongoUri(): string | undefined {
  return env.MONGODB_URI || env.MONGODB_URL;
}

export function isMongoConfigured(): boolean {
  const uri = getMongoUri();
  return Boolean(uri && uri.trim().length > 0);
}

export async function getMongoClient(): Promise<MongoClient> {
  const uri = getMongoUri();
  if (!uri) {
    throw new Error('MONGODB_URI / MONGODB_URL is not configured');
  }

  if (!clientPromise) {
    const client = new MongoClient(uri, {
      minPoolSize: env.MONGODB_MIN_POOL_SIZE,
      maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
    });
    clientPromise = client.connect().then((connected) => {
      mongoClient = connected;
      return connected;
    }).catch((err) => {
      clientPromise = null;
      mongoClient = null;
      throw err;
    });
  }

  return clientPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  const db = client.db(env.MONGODB_DB_NAME || 'converiqo_db');

  if (!indexesEnsured) {
    indexesEnsured = true;
    void Promise.all([
      db.collection('knowledge_documents_meta').createIndex(
        { tenantId: 1, documentId: 1 },
        { unique: true, background: true }
      ),
      db.collection('chat_transcripts').createIndex(
        { tenantId: 1, sessionId: 1, createdAt: -1 },
        { background: true }
      ),
    ]).catch(() => {
      indexesEnsured = false;
    });
  }

  return db;
}

export async function getGridFsBucket(bucketName = 'knowledge_pdfs'): Promise<GridFSBucket> {
  const db = await getMongoDb();
  return new GridFSBucket(db, { bucketName });
}

export async function closeMongoClient(): Promise<void> {
  if (mongoClient) {
    await mongoClient.close().catch(() => {});
    mongoClient = null;
    clientPromise = null;
    indexesEnsured = false;
  }
}
