import { ImageParseService } from './image-parse.service';

import type { OcrService } from '../../../../services/ocr/ocr.service';

const onePixelPng = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489',
  'hex',
);

describe('ImageParseService', () => {
  it('parses png files into OCR-backed image sections', async () => {
    const ocrService = {
      extractText: jest.fn().mockResolvedValue({
        text: 'Invoice total is 42 dollars',
        provider: 'paddle_local',
        blocks: [],
      }),
    } as unknown as jest.Mocked<OcrService>;
    const service = new ImageParseService(ocrService);

    const result = await service.parse({
      buffer: onePixelPng,
      storagePath: '/tmp/uploads/diagram.png',
      extension: '.png',
    });

    expect(result.images).toHaveLength(1);
    expect(result.sections).toEqual([
      expect.objectContaining({
        contentType: 'image_ocr',
        text: 'Invoice total is 42 dollars',
      }),
    ]);
    expect(ocrService.extractText).toHaveBeenCalledWith(
      expect.objectContaining({
        mimeType: 'image/png',
        source: 'image',
        fileName: 'diagram.png',
      }),
    );
    expect(result.images[0]).toEqual(
      expect.objectContaining({
        source: 'file',
        fileName: 'diagram.png',
        mimeType: 'image/png',
        width: 1,
        height: 1,
      }),
    );
  });
});
