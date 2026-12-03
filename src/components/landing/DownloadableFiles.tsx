import React from 'react';
import { db } from '@/lib/db';

export interface PublicDownloadableFile {
  id: string;
  display_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
}

export async function getPublicDownloadableFiles(limit?: number): Promise<PublicDownloadableFile[]> {
  try {
    const query = limit
      ? 'SELECT id, display_name, file_path, file_type, file_size FROM downloadable_files ORDER BY created_at DESC LIMIT $1'
      : 'SELECT id, display_name, file_path, file_type, file_size FROM downloadable_files ORDER BY created_at DESC';
    const result = limit ? await db.query(query, [limit]) : await db.query(query);
    return result.rows;
  } catch (error) {
    console.error('Error fetching downloadable files:', error);
    return [];
  }
}

function getFileIcon(fileType: string) {
  if (fileType.startsWith('image/')) return '🖼️';
  if (fileType.includes('pdf')) return '📄';
  if (fileType.includes('sheet') || fileType.includes('excel')) return '📊';
  if (fileType.includes('document') || fileType.includes('word')) return '📝';
  return '📁';
}

export default function DownloadableFiles({ files }: { files: PublicDownloadableFile[] }) {
  return (
    <section id="descargables" className="bg-gradient-to-br from-gray-50 to-gray-100 py-16 px-4">
      <div className="container mx-auto max-w-3xl">
        <div className="text-center mb-10">
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900">Archivos Descargables</h2>
          <p className="text-gray-600 mt-2">Documentos y reportes de interés.</p>
        </div>
        <div className="bg-white rounded-xl shadow-md overflow-hidden">
          <ul className="divide-y divide-gray-200">
            {files.length === 0 ? (
              <li className="text-gray-500 py-8 text-center">No hay archivos disponibles en este momento.</li>
            ) : (
              files.map((file) => (
                <li
                  key={file.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="text-2xl flex-shrink-0 pt-0.5">{getFileIcon(file.file_type)}</div>
                    <div className="min-w-0">
                      <p className="font-medium text-gray-800 break-words leading-snug">{file.display_name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">{file.file_type}</p>
                    </div>
                  </div>
                  <a
                    href={`/api/download/${file.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="self-start sm:self-center flex-shrink-0 inline-flex items-center gap-2 bg-teal-600 hover:bg-teal-700 text-white font-semibold px-4 py-2 rounded-lg transition"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path d="M3 16a2 2 0 002 2h10a2 2 0 002-2v-4a1 1 0 10-2 0v4H5v-4a1 1 0 10-2 0v4zm7-14a1 1 0 00-1 1v8.586l-2.293-2.293a1 1 0 10-1.414 1.414l4 4a1 1 0 001.414 0l4-4a1 1 0 10-1.414-1.414L11 11.586V3a1 1 0 00-1-1z" />
                    </svg>
                    <span className="hidden sm:inline">Descargar</span>
                  </a>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
    </section>
  );
}
