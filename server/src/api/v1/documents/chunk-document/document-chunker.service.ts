import { Inject, Injectable } from '@nestjs/common';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';

import ragConfig from '../../../../config/rag.config';

import type {
  ParsedDocument,
  ParsedDocumentSection,
  ParsedTable,
} from '../parse-document/document-parser.service';
import type { ConfigType } from '@nestjs/config';
import type { ChunkContentType } from '../../../../types/rag.types';

export type ChunkingParentSection = {
  title?: string;
  content: string;
  pageStart?: number;
  pageEnd?: number;
  tokenCount: number;
};

export type ChunkingTable = ParsedTable & {
  parentSectionIndex?: number;
};

export type ChunkingChildChunk = {
  content: string;
  tokenCount: number;
  parentSectionIndex: number;
  previousChunkIndex?: number;
  nextChunkIndex?: number;
  pageNumber?: number;
  sectionTitle?: string;
  contentType: ChunkContentType;
  sparseText: string;
};

export type ChunkingResult = {
  parentSections: ChunkingParentSection[];
  childChunks: ChunkingChildChunk[];
  tables: ChunkingTable[];
};

@Injectable()
export class DocumentChunkerService {
  constructor(
    @Inject(ragConfig.KEY)
    private readonly config: ConfigType<typeof ragConfig>,
  ) {}

  async split(text: string): Promise<string[]> {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: this.config.RAG_CHUNK_SIZE,
      chunkOverlap: this.config.RAG_CHUNK_OVERLAP,
    });
    const chunks = await splitter.splitText(text);

    return chunks
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length > 0);
  }

  async chunkParsedDocument(document: ParsedDocument): Promise<ChunkingResult> {
    const parentSections = this.createParentSections(document.sections);
    const childChunks = await this.createChildChunks(
      parentSections,
      document.sections,
    );
    const tables = this.attachTablesToParents(document.tables, parentSections);

    return {
      parentSections,
      childChunks,
      tables,
    };
  }

  private createParentSections(
    sections: ParsedDocumentSection[],
  ): ChunkingParentSection[] {
    const parents = sections.map((section) => ({
      title: section.title,
      content: section.text.trim(),
      pageStart: section.pageNumber,
      pageEnd: section.pageNumber,
      tokenCount: this.estimateTokenCount(section.text),
    }));

    return parents.filter((section) => section.content.length > 0);
  }

  private async createChildChunks(
    parents: ChunkingParentSection[],
    sourceSections: ParsedDocumentSection[],
  ): Promise<ChunkingChildChunk[]> {
    const childChunks: ChunkingChildChunk[] = [];

    for (const [parentIndex, parent] of parents.entries()) {
      const sourceSection = sourceSections[parentIndex];
      const splitChunks = await this.splitParentContent(parent);

      for (const splitChunk of splitChunks) {
        childChunks.push({
          content: splitChunk,
          tokenCount: this.estimateTokenCount(splitChunk),
          parentSectionIndex: parentIndex,
          pageNumber: sourceSection?.pageNumber,
          sectionTitle: parent.title,
          contentType: sourceSection?.contentType ?? 'paragraph',
          sparseText: this.createSparseText(parent.title, splitChunk),
        });
      }
    }

    return childChunks.map((chunk, index) => ({
      ...chunk,
      previousChunkIndex: index > 0 ? index - 1 : undefined,
      nextChunkIndex: index < childChunks.length - 1 ? index + 1 : undefined,
    }));
  }

  private async splitParentContent(
    parent: ChunkingParentSection,
  ): Promise<string[]> {
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: this.getChildChunkSize(parent.content),
      chunkOverlap: this.config.RAG_CHUNK_OVERLAP,
    });
    const chunks = await splitter.splitText(parent.content);

    return chunks
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length > 0);
  }

  private getChildChunkSize(content: string): number {
    const lowerContent = content.toLowerCase();

    if (/```|api|endpoint|function|class|method/.test(lowerContent)) {
      return Math.min(this.config.RAG_CHILD_CHUNK_SIZE, 600);
    }

    if (/contract|policy|clause|section|agreement/.test(lowerContent)) {
      return Math.max(this.config.RAG_CHUNK_SIZE, 900);
    }

    return this.config.RAG_CHILD_CHUNK_SIZE;
  }

  private attachTablesToParents(
    tables: ParsedTable[],
    parents: ChunkingParentSection[],
  ): ChunkingTable[] {
    return tables.map((table) => {
      const parentSectionIndex = parents.findIndex((parent) =>
        parent.content.includes(table.textRepresentation),
      );

      if (parentSectionIndex < 0) {
        return table;
      }

      return {
        ...table,
        parentSectionIndex,
      };
    });
  }

  private createSparseText(title: string | undefined, content: string): string {
    return [title, content].filter((value) => value?.trim()).join('\n');
  }

  private estimateTokenCount(content: string): number {
    return Math.ceil(content.length / 4);
  }
}
