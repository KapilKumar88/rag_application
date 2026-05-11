import { Injectable } from '@nestjs/common';

import { createParsedDocument } from '../../../../common/helpers/document-parser.helpers';

import type {
  DocumentFileParser,
  DocumentParseInput,
  ParsedDocument,
} from '../../../../types/document-parser.types';

@Injectable()
export class TextParseService implements DocumentFileParser {
  canParse(extension: string): boolean {
    return extension === '.txt';
  }

  async parse(input: DocumentParseInput): Promise<ParsedDocument> {
    return createParsedDocument({
      text: input.buffer.toString('utf8'),
    });
  }
}
