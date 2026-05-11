import { MdParseService } from './md-parse.service';

import type { OcrService } from '../../../../services/ocr/ocr.service';

describe('MdParseService', () => {
  it('extracts markdown image references and tables', async () => {
    const ocrService = {
      tryExtractText: jest.fn().mockResolvedValue({
        text: '',
        provider: 'disabled',
        blocks: [],
      }),
    } as unknown as jest.Mocked<OcrService>;
    const service = new MdParseService(ocrService);
    const markdown = [
      '# Notes',
      '![System diagram](./assets/system.png)',
      '',
      '| Name | Value |',
      '| --- | --- |',
      '| Mode | Hybrid |',
    ].join('\n');

    const result = await service.parse({
      buffer: Buffer.from(markdown),
      storagePath: '/tmp/uploads/notes.md',
      extension: '.md',
    });

    expect(result.images).toEqual([
      expect.objectContaining({
        source: 'markdown',
        altText: 'System diagram',
        reference: './assets/system.png',
      }),
    ]);
    expect(result.tables).toHaveLength(1);
    expect(result.sections).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          contentType: 'image_ocr',
          text: expect.stringContaining('./assets/system.png'),
        }),
        expect.objectContaining({
          contentType: 'table',
        }),
      ]),
    );
  });

  it('extracts reference-style base64 image definitions', async () => {
    const ocrService = {
      tryExtractText: jest.fn().mockResolvedValue({
        text: 'Dashboard screenshot',
        provider: 'paddle_local',
        blocks: [],
      }),
    } as unknown as jest.Mocked<OcrService>;
    const service = new MdParseService(ocrService);
    const onePixelPng =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADElEQVR4nGNgYGAAAAAEAAHIiZsAAAAASUVORK5CYII=';
    const markdown = [
      '# Manual',
      '![][image1]',
      '',
      `[image1]: <data:image/png;base64,${onePixelPng}>`,
    ].join('\n');

    const result = await service.parse({
      buffer: Buffer.from(markdown),
      storagePath: '/tmp/uploads/manual.md',
      extension: '.md',
    });

    expect(result.images).toEqual([
      expect.objectContaining({
        source: 'markdown',
        mimeType: 'image/png',
        extension: '.png',
        width: 1,
        height: 1,
        textRepresentation: 'Dashboard screenshot',
      }),
    ]);
    expect(ocrService.tryExtractText).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: 'image/png',
        source: 'markdown_referenced_image',
      }),
    );
  });
});
