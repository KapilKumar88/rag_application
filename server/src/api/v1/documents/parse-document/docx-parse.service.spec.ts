import mammoth from 'mammoth';

import { DocxParseService } from './docx-parse.service';

import type { OcrService } from '../../../../services/ocr/ocr.service';

describe('DocxParseService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('maps Mammoth HTML tables into parsed table sections', async () => {
    jest.spyOn(mammoth, 'extractRawText').mockResolvedValue({
      value: 'Document text',
      messages: [],
    });
    jest.spyOn(mammoth, 'convertToHtml').mockResolvedValue({
      value: [
        '<p>Document text</p>',
        '<table>',
        '<tr><th>Name</th><th>Role</th></tr>',
        '<tr><td>Kapil</td><td>Admin</td></tr>',
        '<tr><td>Riya</td><td>Reviewer</td></tr>',
        '</table>',
      ].join(''),
      messages: [],
    });

    const ocrService = {
      tryExtractText: jest.fn(),
    } as unknown as jest.Mocked<OcrService>;
    const service = new DocxParseService(ocrService);

    const result = await service.parse({
      buffer: Buffer.from('docx'),
      extension: '.docx',
      storagePath: '/tmp/table.docx',
    });

    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]).toEqual(
      expect.objectContaining({
        title: 'DOCX Table 1',
        columns: ['Name', 'Role'],
        rows: [
          {
            Name: 'Kapil',
            Role: 'Admin',
          },
          {
            Name: 'Riya',
            Role: 'Reviewer',
          },
        ],
      }),
    );
    expect(result.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          contentType: 'table',
          title: 'DOCX Table 1',
        }),
      ]),
    );
  });
});
