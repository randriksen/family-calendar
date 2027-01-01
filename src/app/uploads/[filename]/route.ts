import { NextRequest, NextResponse } from 'next/server';
import { resolveUpload } from '@/lib/uploads';
import fs from 'fs';
import path from 'path';

// Only photos are served. Uploaded .ics files are read by the server and hold
// private events, so they are never handed out.
const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
};

export async function GET(_req: NextRequest, { params }: { params: { filename: string } }) {
  const contentType = IMAGE_TYPES[path.extname(params.filename).toLowerCase()];
  const filepath = contentType ? resolveUpload(params.filename) : null;
  if (!filepath) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const data = fs.readFileSync(filepath);
  return new NextResponse(data, {
    headers: { 'Content-Type': contentType, 'X-Content-Type-Options': 'nosniff' },
  });
}
