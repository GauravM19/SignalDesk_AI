/** Search the loaded snapshot without mutating it or claiming to search feed contents. */
export function filterSources(sources, query) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return sources;
  return sources.filter(source => {
    const text = [source.name, source.type, source.url].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
}
