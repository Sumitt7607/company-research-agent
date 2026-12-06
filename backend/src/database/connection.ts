import mongoose from 'mongoose';
import { env } from '../config/env.js';

let isConnected = false;
let lastConnectionError: string | null = null;

export async function connectDatabase(uriOverride?: string): Promise<boolean> {
  const uri = uriOverride ?? env.MONGODB_URI;
  if (!uri || uri.trim().length === 0) {
    isConnected = false;
    lastConnectionError = 'MONGODB_URI is not configured in environment variables.';
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    lastConnectionError = null;
    return true;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    });
    isConnected = true;
    lastConnectionError = null;
    return true;
  } catch (err) {
    isConnected = false;
    lastConnectionError = err instanceof Error ? err.message : 'Unknown MongoDB connection error';
    console.error('[Database] Connection failed:', lastConnectionError);
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  isConnected = false;
}

export function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    configured: Boolean(env.MONGODB_URI && env.MONGODB_URI.trim().length > 0),
    connected: readyState === 1 && isConnected,
    readyState,
    error: lastConnectionError,
  };
}
