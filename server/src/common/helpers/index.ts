export const parseCsvString = (value: string | null | undefined): string[] => {
  if (typeof value !== 'string' || value.length === 0) {
    return [];
  }

  const parsedItems: string[] = [];

  for (const item of value.split(',')) {
    if (typeof item !== 'string') {
      continue;
    }

    const trimmedItem = item.trim();

    if (trimmedItem.length > 0) {
      parsedItems.push(trimmedItem);
    }
  }

  return parsedItems;
};

export { extractTextContent } from './message-content.helpers';
export { isRecord } from './object.helpers';
