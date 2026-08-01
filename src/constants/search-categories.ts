export const SEARCH_CATEGORIES = [
  'strictly_sequential',
  'locally_grouped',
  'whole_passage_search',
] as const;

export type SearchCategory = typeof SEARCH_CATEGORIES[number];

export function isValidSearchCategory(value: string): value is SearchCategory {
  return (SEARCH_CATEGORIES as readonly string[]).includes(value);
}

// UC3 step 6: strategy hint text per category, per 2.2.3.
export const LEVEL_1_HINT_TEXT: Record<SearchCategory, string> = {
  strictly_sequential:
    'This question follows the passage in order. The answer should appear after the answer to the previous question in this block.',
  locally_grouped:
    'This question does not necessarily follow passage order, but the answer is drawn from the same bounded section of the passage as the other questions in this block.',
  whole_passage_search:
    'There is no order-based shortcut for this question type. You will need to scan the entire passage rather than search near your previous answer.',
};