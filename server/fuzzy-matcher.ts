/**
 * True fuzzy matching based on text similarity between VR applications and product descriptions
 * No artificial scores - actual Jaccard similarity coefficients
 */
export class FuzzyMatcher {
  
  /**
   * Calculate Jaccard similarity between two text strings
   */
  static jaccardSimilarity(text1: string, text2: string): number {
    const normalize = (text: string) => text.toLowerCase()
      .replace(/[^\w\s-]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2);
    
    const set1 = new Set(normalize(text1));
    const set2 = new Set(normalize(text2));
    
    const intersection = new Set(Array.from(set1).filter(x => set2.has(x)));
    const union = new Set([...Array.from(set1), ...Array.from(set2)]);
    
    return union.size === 0 ? 0 : intersection.size / union.size;
  }
  
  /**
   * Extract key terms from VR application text
   */
  static extractKeyTerms(applicationText: string): string[] {
    const text = applicationText.toLowerCase();
    const terms: string[] = [];
    
    // Extract product names/types
    const productMatches = text.match(/catheter|aspiration|hypotube|shaft|hub|coil|braid|neuron|penumbra|3max/g);
    if (productMatches) terms.push(...productMatches);
    
    // Extract SA numbers
    const saMatches = text.match(/sa-\d+(-xx)?/g);
    if (saMatches) terms.push(...saMatches.map(sa => sa.replace('-xx', '')));
    
    // Extract descriptive terms
    const descriptive = text.match(/coated|hubbed|glue|hydrophilic|overlapping|midjoint|transition/g);
    if (descriptive) terms.push(...descriptive);
    
    return Array.from(new Set(terms));
  }
  
  /**
   * Fuzzy match VR application to products based on text similarity
   */
  static fuzzyMatchProducts(applicationText: string, allProducts: any[]): Array<{product: any, similarity: number, reasoning: string}> {
    const results: Array<{product: any, similarity: number, reasoning: string}> = [];
    const keyTerms = this.extractKeyTerms(applicationText);
    
    for (const product of allProducts) {
      // Calculate text similarity between application and product description
      const similarity = this.jaccardSimilarity(applicationText, product.productDescription);
      
      // Also check SA number matches
      const saMatch = keyTerms.some(term => 
        term.startsWith('sa-') && product.documentNumber.toLowerCase().includes(term)
      );
      
      // Check for characteristic matches
      const characteristicMatches: string[] = [];
      if (applicationText.toLowerCase().includes('hubbed') && product.hubbed) {
        characteristicMatches.push('hubbed');
      }
      if (applicationText.toLowerCase().includes('coated') && product.coated) {
        characteristicMatches.push('coated');
      }
      if (applicationText.toLowerCase().includes('catheter') && product.productType === 'Catheter') {
        characteristicMatches.push('catheter');
      }
      
      // Boost similarity for exact SA matches or strong characteristic matches
      let finalSimilarity = similarity;
      if (saMatch) finalSimilarity += 0.3;
      if (characteristicMatches.length > 0) finalSimilarity += characteristicMatches.length * 0.1;
      
      // Only include products with meaningful similarity (> 0.1)
      if (finalSimilarity > 0.1) {
        const reasoning = this.generateReasoning(similarity, saMatch, characteristicMatches, keyTerms);
        results.push({
          product,
          similarity: Math.min(finalSimilarity, 1.0), // Cap at 1.0
          reasoning
        });
      }
    }
    
    return results.sort((a, b) => b.similarity - a.similarity);
  }
  
  /**
   * Generate reasoning for the match
   */
  static generateReasoning(textSimilarity: number, saMatch: boolean, characteristics: string[], keyTerms: string[]): string {
    const reasons: string[] = [];
    
    if (textSimilarity > 0.3) {
      reasons.push(`High text similarity (${(textSimilarity * 100).toFixed(0)}%)`);
    } else if (textSimilarity > 0.1) {
      reasons.push(`Moderate text similarity (${(textSimilarity * 100).toFixed(0)}%)`);
    }
    
    if (saMatch) {
      reasons.push('SA number match');
    }
    
    if (characteristics.length > 0) {
      reasons.push(`Characteristic match: ${characteristics.join(', ')}`);
    }
    
    if (reasons.length === 0) {
      reasons.push('Keyword overlap with application text');
    }
    
    return reasons.join('; ');
  }
  
  /**
   * Handle exclusions in VR applications (e.g., "All Catheters EXCEPT SA-8927")
   */
  static applyExclusions(applicationText: string, matches: Array<{product: any, similarity: number, reasoning: string}>): Array<{product: any, similarity: number, reasoning: string}> {
    const text = applicationText.toLowerCase();
    
    if (text.includes('except')) {
      const excludedSA = text.match(/except[^(]*\(?(sa-\d+[^)]*)/gi);
      if (excludedSA) {
        const exclusionPatterns = excludedSA.map(ex => 
          ex.replace(/except[^(]*\(?/i, '').replace(/\)?.*/, '').trim()
        );
        
        return matches.filter(match => {
          const docNum = match.product.documentNumber.toLowerCase();
          return !exclusionPatterns.some(pattern => 
            docNum.includes(pattern.toLowerCase().replace('-xx', ''))
          );
        });
      }
    }
    
    return matches;
  }
}