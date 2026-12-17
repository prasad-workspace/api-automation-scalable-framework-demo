const allowedTags = new Set(['smoke', 'sanity', 'regression', 'auth', 'negative', 'boundary']);

export function parseTestTags(value: unknown): string[] {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('Each test case must define at least one value in the test_tags column.');
  }

  const tags = value.split(',').map(tag => tag.trim());
  if (tags.some(tag => tag === '')) {
    throw new Error(`Invalid test_tags value "${value}": tags must be comma-separated names.`);
  }

  const unknownTags = [...new Set(tags)].filter(tag => !allowedTags.has(tag));
  if (unknownTags.length > 0) {
    throw new Error(`Unknown test tag(s): ${unknownTags.join(', ')}. Allowed tags: ${[...allowedTags].join(', ')}.`);
  }

  return [...new Set(tags)].map(tag => `@${tag}`);
}
