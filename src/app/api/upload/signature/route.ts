import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { v2 as cloudinary } from 'cloudinary';
import { authOptions } from '@/lib/auth';
import {
  ALLOWED_UPLOAD_TYPES,
  buildCloudinaryPublicId,
  resolveUploadMimeType,
} from '@/lib/upload';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (!session || (role !== 'admin' && role !== 'editor')) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json(
      { error: 'Cloudinary no está configurado en el servidor.' },
      { status: 500 }
    );
  }

  try {
    const { fileName, fileType, fileSize } = await request.json();
    if (!fileName) {
      return NextResponse.json({ error: 'Falta el nombre del archivo.' }, { status: 400 });
    }

    const mimeType = resolveUploadMimeType(fileName, fileType);
    if (!ALLOWED_UPLOAD_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Tipo de archivo no permitido. Solo se aceptan imágenes, PDF, Excel, Word, CSV y TXT.' },
        { status: 400 }
      );
    }

    const maxSize = 10 * 1024 * 1024;
    if (typeof fileSize === 'number' && fileSize > maxSize) {
      return NextResponse.json(
        { error: 'El archivo supera los 10 MB permitidos por Cloudinary. Usa la opción "Agregar enlace (URL)" o comprímelo.' },
        { status: 400 }
      );
    }

    const isImage = mimeType.startsWith('image/');
    const resourceType = isImage ? 'image' : 'raw';
    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign: Record<string, string | number> = { timestamp };

    if (!isImage) {
      paramsToSign.public_id = buildCloudinaryPublicId(fileName);
    }

    const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

    return NextResponse.json({
      cloudName,
      apiKey,
      timestamp,
      signature,
      resourceType,
      publicId: paramsToSign.public_id || null,
      mimeType,
    });
  } catch (error) {
    console.error('Error generating Cloudinary signature:', error);
    return NextResponse.json(
      { error: 'No se pudo preparar la subida del archivo.' },
      { status: 500 }
    );
  }
}
