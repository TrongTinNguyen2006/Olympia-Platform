import mongoose from 'mongoose';

// Disable buffering globally so that queries fail fast if the connection is down
mongoose.set('bufferCommands', false);

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/olympia';

export async function connectDB(): Promise<typeof mongoose | null> {
  if (!process.env.MONGO_URI) {
    console.log('📦 Local storage simulation active (MONGO_URI not set).');
    return null;
  }

  try {
    const conn = await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 1500,
      connectTimeoutMS: 1500
    });
    console.log(`📡 MongoDB Connected: ${conn.connection.host}`);
    return conn;
  } catch {
    console.log('📦 External database unavailable in sandbox environment — running with in-memory and local JSON database storage.');
    return null;
  }
}
