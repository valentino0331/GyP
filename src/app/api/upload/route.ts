import { NextRequest, NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import {
  ALLOWED_UPLOAD_TYPES,
  buildCloudinaryPublicId,
  resolveUploadMimeType,
} from '@/lib/upload';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: 'No se recibió ningún archivo' },
        { status: 400 }
      );
    }

    const mimeType = resolveUploadMimeType(file.name, file.type);
    if (!ALLOWED_UPLOAD_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Tipo de archivo no permitido. Solo se aceptan imágenes, PDF, Excel, Word, CSV y TXT.' },
        { status: 400 }
      );
    }

    // Validar tamaño (máximo 10MB para Cloudinary)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: 'El archivo es demasiado grande. Máximo 10MB' },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Usar 'image' solo para imágenes; PDFs y documentos van como 'raw'
    // para evitar el bloqueo 401 ("PDF delivery is disabled") de Cloudinary.
    const isImage = mimeType.startsWith('image/');
    const uploadOptions = isImage
      ? { resource_type: 'image' as const }
      : {
          resource_type: 'raw' as const,
          public_id: buildCloudinaryPublicId(file.name),
        };

    const uploadResult = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        uploadOptions,
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        }
      );
      uploadStream.end(buffer);
    });

    // @ts-ignore
    const { secure_url, original_filename, public_id } = uploadResult;

    return NextResponse.json(
      { url: secure_url, fileName: original_filename || public_id || file.name },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error uploading file to Cloudinary:', error);
    return NextResponse.json(
      { error: 'Error al subir el archivo' },
      { status: 500 }
    );
  }
}
