import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import { db } from '@/lib/db';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const dynamic = 'force-dynamic';

function buildSignedCloudinaryUrl(fileUrl: string): string | null {
  try {
    const parsed = new URL(fileUrl);
    if (!parsed.hostname.includes('res.cloudinary.com')) {
      return null;
    }

    // Formato típico: /<cloud_name>/<resource_type>/upload/(v12345/)?<public_id>
    const match = parsed.pathname.match(/^\/[^/]+\/(image|raw|video)\/upload\/(?:v\d+\/)?(.+)$/);
    if (!match) {
      return null;
    }

    const resourceType = match[1] as 'image' | 'raw' | 'video';
    const fullPublicId = decodeURIComponent(match[2]);

    if (resourceType === 'raw') {
      return cloudinary.utils.private_download_url(fullPublicId, '', {
        resource_type: 'raw',
        type: 'upload',
      });
    }

    const lastDot = fullPublicId.lastIndexOf('.');
    const publicId = lastDot > 0 ? fullPublicId.slice(0, lastDot) : fullPublicId;
    const format = lastDot > 0 ? fullPublicId.slice(lastDot + 1) : '';

    return cloudinary.utils.private_download_url(publicId, format, {
      resource_type: resourceType,
      type: 'upload',
    });
  } catch {
    return null;
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const result = await db.query(
      'SELECT file_path FROM downloadable_files WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
    }

    const filePath: string = result.rows[0].file_path;

    if (filePath.includes('res.cloudinary.com')) {
      try {
        const headRes = await fetch(filePath, { method: 'HEAD' });
        if (headRes.ok) {
          return NextResponse.redirect(filePath);
        }
      } catch {
        // Si falla el HEAD, intentamos generar URL firmada
      }

      const signedUrl = buildSignedCloudinaryUrl(filePath);
      if (signedUrl) {
        return NextResponse.redirect(signedUrl);
      }
    }

    return NextResponse.redirect(filePath);
  } catch (error) {
    console.error('Error redirecting to downloadable file:', error);
    return NextResponse.json({ error: 'Error al descargar el archivo' }, { status: 500 });
  }
}
