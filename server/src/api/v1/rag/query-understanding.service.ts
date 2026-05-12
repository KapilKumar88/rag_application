import { Injectable } from '@nestjs/common';

import type {
  QueryIntent,
  QueryUnderstandingResult,
} from '../../../types/rag.types';

@Injectable()
export class QueryUnderstandingService {
  understand(query: string, documentIds?: string[]): QueryUnderstandingResult {
    const normalizedQuery = query.trim();
    const lowerQuery = normalizedQuery.toLowerCase();
    const exactTerms = this.detectExactTerms(normalizedQuery);
    const intent = this.detectIntent({
      query: normalizedQuery,
      lowerQuery,
      exactTerms,
      documentIds,
    });

    return {
      intent,
      rewrittenQuery: this.rewriteQuery(normalizedQuery),
      shouldUseMultiQuery:
        exactTerms.length === 0 &&
        (normalizedQuery.split(/\s+/).length <= 3 ||
          /^(help|explain|issue|problem|details)$/i.test(normalizedQuery)),
      shouldUseKeywordBoost:
        exactTerms.length > 0 ||
        intent === 'exact_lookup' ||
        intent === 'code_or_api_question',
      shouldUseTableSearch: intent === 'table_or_number_question',
      shouldUseDocumentLevelRetrieval:
        intent === 'summary' || intent === 'comparison',
      detectedDocumentRefs: this.detectDocumentRefs(normalizedQuery),
      detectedExactTerms: exactTerms,
    };
  }

  private detectIntent(params: {
    query: string;
    lowerQuery: string;
    exactTerms: string[];
    documentIds?: string[];
  }): QueryIntent {
    if (this.isSummaryQuery(params.lowerQuery)) {
      return 'summary';
    }

    if (this.isComparisonQuery(params.lowerQuery)) {
      return 'comparison';
    }

    if (this.isTableOrNumberQuery(params.lowerQuery)) {
      return 'table_or_number_question';
    }

    if (this.isCodeOrApiQuery(params.query)) {
      return 'code_or_api_question';
    }

    if (params.exactTerms.length > 0) {
      return 'exact_lookup';
    }

    if ((params.documentIds?.length ?? 0) > 1) {
      return 'multi_document_question';
    }

    if ((params.documentIds?.length ?? 0) === 1) {
      return 'specific_document_question';
    }

    return 'semantic_question';
  }

  private detectExactTerms(query: string): string[] {
    const patterns = [
      /\b[A-Z]{2,}-\d{3,}[A-Z0-9-]*\b/g,
      /\bINV-\d{4}-\d{3,}\b/gi,
      /\bE\d{3,}\b/g,
      /\b[A-Z]{2,}\d{3,}\b/g,
      /\b(?:section|clause|article)\s+\d+(?:\.\d+)*\b/gi,
      /\/[a-z0-9/_:-]+/gi,
    ];

    return Array.from(
      new Set(
        patterns.flatMap((pattern) =>
          Array.from(query.matchAll(pattern)).map((match) => match[0]),
        ),
      ),
    );
  }

  private detectDocumentRefs(query: string): string[] {
    return Array.from(
      query.matchAll(
        /\b[\w.-]+\.(pdf|docx|txt|csv|xlsx|xls|xlsm|xlsb|ods|md)\b/gi,
      ),
    ).map((match) => match[0]);
  }

  private rewriteQuery(query: string): string | undefined {
    const trimmedQuery = query.trim();

    if (!trimmedQuery.endsWith('?') && trimmedQuery.split(/\s+/).length > 3) {
      return `${trimmedQuery}?`;
    }

    return undefined;
  }

  private isSummaryQuery(query: string): boolean {
    return /\b(summary|summarize|overview|brief|gist|key points)\b/.test(query);
  }

  private isComparisonQuery(query: string): boolean {
    return /\b(compare|comparison|difference|versus| vs |better|between)\b/.test(
      query,
    );
  }

  private isTableOrNumberQuery(query: string): boolean {
    return /\b(total|amount|price|cost|highest|lowest|average|sum|invoice|number|gst|tax|rate|percentage|quantity)\b/.test(
      query,
    );
  }

  private isCodeOrApiQuery(query: string): boolean {
    return /\/[a-z0-9/_:-]+|```|\b(api|endpoint|function|method|class|error code|stack trace)\b/i.test(
      query,
    );
  }
}
