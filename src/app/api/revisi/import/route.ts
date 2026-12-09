import { NextResponse } from 'next/server';

import { handleBookingApiError, NO_STORE_HEADERS } from '@/lib/api-helpers';
import { parseRevisionPdfBuffer, RevisionValidationError } from '@/lib/revisi-pdf-parser';
import { requireDemoRole } from '@/lib/session';
import { validateRevisionProposal } from '@/lib/treasury-service';

export const dynamic = 'force-dynamic';

const MAX_PDF_BYTES = 5 * 1024 * 1024;

export async function POST(request: Request): Promise<NextResponse> {
  try {
    await requireDemoRole(
      'KEU-SATKER',
      'Hanya Keuangan Satker (KEU-SATKER) yang dapat mengimpor PDF revisi anggaran.',
    );

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new RevisionValidationError('Unggahan harus menggunakan multipart/form-data.');
    }

    const uploaded = formData.get('file');
    if (
      typeof uploaded !== 'object' ||
      uploaded === null ||
      typeof uploaded.arrayBuffer !== 'function'
    ) {
      throw new RevisionValidationError('Berkas PDF revisi (field "file") wajib disertakan.');
    }

    if (uploaded.size === 0 || uploaded.size > MAX_PDF_BYTES) {
      throw new RevisionValidationError('Ukuran berkas PDF tidak valid atau melebihi 5 MB.');
    }

    const buffer = await uploaded.arrayBuffer();
    const parsed = await parseRevisionPdfBuffer(buffer);
    const preview = validateRevisionProposal(parsed);

    return NextResponse.json({ preview }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleBookingApiError(error);
  }
}
