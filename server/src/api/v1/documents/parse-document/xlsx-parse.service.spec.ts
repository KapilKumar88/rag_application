import * as XLSX from 'xlsx';

import { XlsxParseService } from './xlsx-parse.service';

import type { BookType } from 'xlsx';

function createWorkbookBuffer(bookType: BookType): Buffer {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['Name', 'Role', 'Active'],
    ['Kapil', 'Admin', true],
    ['Riya', 'Reviewer', false],
  ]);

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Users');

  const output = XLSX.write(workbook, {
    type: 'buffer',
    bookType,
  }) as Uint8Array;

  return Buffer.from(output);
}

describe('XlsxParseService', () => {
  const service = new XlsxParseService();

  it.each(['.xlsx', '.xls', '.xlsm', '.xlsb', '.ods'])(
    'supports %s files',
    (extension) => {
      expect(service.canParse(extension)).toBe(true);
    },
  );

  it('parses xlsx worksheets into table sections', async () => {
    const result = await service.parse({
      buffer: createWorkbookBuffer('xlsx'),
      extension: '.xlsx',
      storagePath: '/tmp/users.xlsx',
    });

    expect(result.tables).toHaveLength(1);
    expect(result.tables[0]?.title).toBe('Users');
    expect(result.tables[0]?.columns).toEqual(['Name', 'Role', 'Active']);
    expect(result.tables[0]?.rows).toEqual([
      { Name: 'Kapil', Role: 'Admin', Active: 'TRUE' },
      { Name: 'Riya', Role: 'Reviewer', Active: 'FALSE' },
    ]);
    expect(result.sections[0]?.contentType).toBe('table');
    expect(result.text).toContain('Users');
  });

  it('parses legacy xls worksheets with the same contract', async () => {
    const result = await service.parse({
      buffer: createWorkbookBuffer('xls'),
      extension: '.xls',
      storagePath: '/tmp/users.xls',
    });

    expect(result.tables[0]?.columns).toEqual(['Name', 'Role', 'Active']);
    expect(result.tables[0]?.rows[0]).toEqual({
      Name: 'Kapil',
      Role: 'Admin',
      Active: 'TRUE',
    });
  });

  it('parses ods worksheets with the same contract', async () => {
    const result = await service.parse({
      buffer: createWorkbookBuffer('ods'),
      extension: '.ods',
      storagePath: '/tmp/users.ods',
    });

    expect(result.tables[0]?.columns).toEqual(['Name', 'Role', 'Active']);
    expect(result.tables[0]?.rows[1]).toEqual({
      Name: 'Riya',
      Role: 'Reviewer',
      Active: 'FALSE',
    });
  });
});
