import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { unlink, stat } from 'fs/promises';
import path from 'path';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  // @ts-ignore
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  // @ts-ignore
  const userId = session.user.id || null;

  try {
    const { displayName, fileName, originalName, filePath, fileType, fileSize } = await request.json();

    if (!displayName || !fileName || !originalName || !filePath) {
      return NextResponse.json({ error: 'Faltan datos del archivo' }, { status: 400 });
    }

    const safeDisplayName = String(displayName).trim().slice(0, 255);
    const safeFileName = String(fileName).trim().slice(0, 255);
    const safeOriginalName = String(originalName).trim().slice(0, 255);
    const safeFilePath = String(filePath).trim();
    const safeFileType = String(fileType || 'application/pdf').trim().slice(0, 100);
    const safeFileSize = Number.isFinite(Number(fileSize)) ? Number(fileSize) : 0;

    const insertRecord = () =>
      db.query(
        `INSERT INTO downloadable_files (display_name, file_name, original_name, file_path, file_type, file_size, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, display_name, file_path, file_type, file_size, created_at`,
        [safeDisplayName, safeFileName, safeOriginalName, safeFilePath, safeFileType, safeFileSize, userId]
      );

    try {
      const result = await insertRecord();
      return NextResponse.json(result.rows[0], { status: 201 });
    } catch (insertError: any) {
      if (insertError?.code === '22001') {
        await db.query('ALTER TABLE downloadable_files ALTER COLUMN file_path TYPE TEXT');
        const retryResult = await insertRecord();
        return NextResponse.json(retryResult.rows[0], { status: 201 });
      }
      throw insertError;
    }
  } catch (error) {
    console.error('Error creating downloadable file record:', error);
    return NextResponse.json({ error: 'Error al crear el registro del archivo' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const files = await db.query('SELECT id, display_name, file_path, file_type, file_size, created_at FROM downloadable_files ORDER BY created_at DESC');
    return NextResponse.json(files.rows, { status: 200 });
  } catch (error) {
    console.error('Error fetching downloadable files:', error);
    return NextResponse.json({ error: 'Error al obtener los archivos' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  // @ts-ignore
  if (!session || session.user.role !== 'admin') {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'Falta el ID del archivo' }, { status: 400 });
  }

  try {
    // 1. Obtener la información del archivo de la base de datos
    const fileResult = await db.query('SELECT file_path FROM downloadable_files WHERE id = $1', [id]);
    if (fileResult.rows.length === 0) {
      return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });
    }
    const { file_path } = fileResult.rows[0];

    // 2. Eliminar el archivo del sistema de archivos solo si es ruta local
    if (file_path && !file_path.startsWith('http://') && !file_path.startsWith('https://')) {
      const fullPath = path.join(process.cwd(), 'public', file_path);
      try {
        await stat(fullPath);
        await unlink(fullPath);
      } catch (fsError: any) {
        if (fsError.code !== 'ENOENT') {
          throw fsError;
        }
        console.warn(`File not found at path: ${fullPath}, proceeding to delete DB record.`);
      }
    }

    // 3. Eliminar el registro de la base de datos
    await db.query('DELETE FROM downloadable_files WHERE id = $1', [id]);

    return NextResponse.json({ message: 'Archivo eliminado correctamente' }, { status: 200 });
  } catch (error) {
    console.error('Error deleting file:', error);
    return NextResponse.json({ error: 'Error al eliminar el archivo' }, { status: 500 });
  }
}
