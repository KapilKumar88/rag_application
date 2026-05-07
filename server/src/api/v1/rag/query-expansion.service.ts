import { Injectable } from '@nestjs/common';

@Injectable()
export class QueryExpansionService {
  expand(query: string): string[] {
    const normalizedQuery = query.trim();

    if (!normalizedQuery) {
      return [];
    }

    const lowerQuery = normalizedQuery.toLowerCase();
    const expansions = new Set<string>([normalizedQuery]);

    if (lowerQuery.includes('login')) {
      expansions.add('authentication issue');
      expansions.add('password reset account access');
      expansions.add('sign in troubleshooting');
    }

    if (lowerQuery.includes('leave')) {
      expansions.add('time off policy');
      expansions.add('employee absence request');
      expansions.add('vacation approval process');
    }

    if (lowerQuery.includes('refund')) {
      expansions.add('return policy');
      expansions.add('repayment terms');
      expansions.add('cancellation refund conditions');
    }

    if (expansions.size === 1) {
      expansions.add(`${normalizedQuery} policy`);
      expansions.add(`${normalizedQuery} procedure`);
      expansions.add(`${normalizedQuery} details`);
    }

    return Array.from(expansions).slice(0, 5);
  }
}
