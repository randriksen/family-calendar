import fs from 'fs';
import path from 'path';
import { UPLOADS_PATH } from '@/lib/db';

// Every upload is stored as "<uuid>.<extension>". Anything with a separator,
// a leading dot or another character is not one of ours.
const SAFE_NAME = /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/;

/** True for a plain file name: no folders, no "..", no absolute path. */
export function isUploadName(name: unknown): name is string {
  return typeof name === 'string' && name.length <= 255 && SAFE_NAME.test(name);
}

/**
 * Full path of an uploaded file, or null when the name is not a plain file
 * name or does not point at a regular file directly inside UPLOADS_PATH.
 * Use this for every name that comes from a request or from the database.
 */
export function resolveUpload(name: unknown): string | null {
  if (!isUploadName(name)) return null;
  const full = path.join(UPLOADS_PATH, name);
  try {
    if (!fs.lstatSync(full).isFile()) return null;
  } catch {
    return null;
  }
  return full;
}
