import { isRecord } from './object.helpers';

export function extractTextContent(content: unknown): string {
  if (typeof content === 'string') {
    return content;
  }

  if (!Array.isArray(content)) {
    return '';
  }

  return content
    .map((block) => {
      if (!isRecord(block)) {
        return '';
      }

      if (typeof block.text === 'string') {
        return block.text;
      }

      if (typeof block.content === 'string') {
        return block.content;
      }

      return '';
    })
    .join('');
}
