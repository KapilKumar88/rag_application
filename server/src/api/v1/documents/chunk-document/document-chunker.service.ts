import { Inject, Injectable } from '@nestjs/common';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

import documentsConfig from '../../../../config/documents.config';

import type { ConfigType } from '@nestjs/config';

@Injectable()
export class DocumentChunkerService {
  constructor(
    @Inject(documentsConfig.KEY)
    private readonly config: ConfigType<typeof documentsConfig>,
  ) {}

  async split(text: string): Promise<string[]> {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: this.config.DOCUMENT_CHUNK_SIZE,
      chunkOverlap: this.config.DOCUMENT_CHUNK_OVERLAP,
    });
    const chunks = await splitter.splitText(text);

    return chunks
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length > 0);
  }
}
