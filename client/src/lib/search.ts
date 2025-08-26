import { VRSection } from "@shared/schema";

// Simple fuzzy search implementation
export const searchSections = (sections: VRSection[], query: string): VRSection[] => {
  if (!query.trim()) return [];

  const normalizedQuery = query.toLowerCase().trim();
  const searchTerms = normalizedQuery.split(' ').filter(term => term.length > 0);

  const results = sections.map(section => {
    let score = 0;
    const searchableText = [
      section.title,
      section.scrapCode,
      section.application,
      section.issue,
      section.standard,
      section.minimumAcceptable,
      section.rationale
    ].filter(Boolean).join(' ').toLowerCase();

    // Exact title match gets highest score
    if (section.title.toLowerCase().includes(normalizedQuery)) {
      score += 100;
    }

    // Scrap code exact match
    if (section.scrapCode?.toLowerCase().includes(normalizedQuery)) {
      score += 90;
    }

    // Term matching with scoring
    searchTerms.forEach(term => {
      if (searchableText.includes(term)) {
        score += term.length; // Longer terms get higher scores
      }
    });

    // Fuzzy matching for typos (simple implementation)
    if (score === 0) {
      searchTerms.forEach(term => {
        if (term.length >= 3) {
          // Check for partial matches
          const words = searchableText.split(' ');
          words.forEach(word => {
            if (word.includes(term) || term.includes(word)) {
              score += 10;
            }
          });
        }
      });
    }

    return { section, score };
  });

  return results
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(result => result.section);
};

// Advanced search with filters
export interface SearchFilters {
  scrapCodeRange?: string; // '100s', '200s', etc.
  hasImages?: boolean;
  priority?: 'high' | 'medium' | 'low';
}

export const advancedSearch = (
  sections: VRSection[], 
  query: string, 
  filters: SearchFilters = {}
): VRSection[] => {
  let results = searchSections(sections, query);

  // Apply filters
  if (filters.scrapCodeRange) {
    const range = filters.scrapCodeRange;
    results = results.filter(section => {
      if (!section.scrapCode) return range === 'N/A';
      const code = parseInt(section.scrapCode);
      switch (range) {
        case '100s': return code >= 100 && code < 200;
        case '200s': return code >= 200 && code < 300;
        case '400s': return code >= 400 && code < 500;
        case '500s': return code >= 500 && code < 600;
        case '600s': return code >= 600 && code < 700;
        case '700s': return code >= 700 && code < 800;
        default: return true;
      }
    });
  }

  if (filters.hasImages !== undefined) {
    results = results.filter(section => {
      const hasImages = section.images && section.images.length > 0;
      return hasImages === filters.hasImages;
    });
  }

  return results;
};
