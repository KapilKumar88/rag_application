import { PDFParse } from 'pdf-parse';

import { PdfParseService } from './pdf-parse.service';

import type { OcrService } from '../../../../services/ocr/ocr.service';
import type { TableResult } from 'pdf-parse';

jest.mock('pdf-parse', () => ({
  PDFParse: jest.fn(),
}));

type PdfParseMock = {
  getText: jest.Mock<Promise<{ text: string }>, []>;
  getImage: jest.Mock<
    Promise<{
      pages: Array<{
        pageNumber: number;
        images: [];
      }>;
    }>,
    [unknown?]
  >;
  getTable: jest.Mock<Promise<TableResult>, []>;
  destroy: jest.Mock<Promise<void>, []>;
};

function createTableResult(): TableResult {
  return {
    total: 1,
    pages: [
      {
        num: 1,
        tables: [
          [
            ['1', '2', '3', '4'],
            ['10', '20', '30', '40'],
          ],
        ],
      },
    ],
    mergedTables: [],
  } as TableResult;
}

describe('PdfParseService', () => {
  beforeEach(() => {
    const pdfParseClass = PDFParse as jest.MockedClass<typeof PDFParse>;

    pdfParseClass.mockImplementation(() => {
      const parser: PdfParseMock = {
        getText: jest.fn().mockResolvedValue({
          text: 'PDF text',
        }),
        getImage: jest.fn().mockResolvedValue({
          pages: [],
        }),
        getTable: jest.fn().mockResolvedValue(createTableResult()),
        destroy: jest.fn().mockResolvedValue(undefined),
      };

      return parser as unknown as PDFParse;
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('maps pdf-parse tables into parsed table sections', async () => {
    const ocrService = {
      tryExtractText: jest.fn(),
    } as unknown as jest.Mocked<OcrService>;
    const service = new PdfParseService(ocrService);

    const result = await service.parse({
      buffer: Buffer.from('pdf'),
      extension: '.pdf',
      storagePath: '/tmp/simple-table.pdf',
    });

    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]).toEqual(
      expect.objectContaining({
        title: 'Page 1 Table 1',
        pageNumber: 1,
        columns: ['Column 1', 'Column 2', 'Column 3', 'Column 4'],
        rows: [
          {
            'Column 1': '1',
            'Column 2': '2',
            'Column 3': '3',
            'Column 4': '4',
          },
          {
            'Column 1': '10',
            'Column 2': '20',
            'Column 3': '30',
            'Column 4': '40',
          },
        ],
      }),
    );
    expect(result.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          contentType: 'table',
          title: 'Page 1 Table 1',
        }),
      ]),
    );
  });
});
