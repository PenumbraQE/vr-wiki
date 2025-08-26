/**
 * Smart Product Matcher - Logic-based matching that understands VR application rules
 * instead of relying purely on text similarity
 */
export class SmartProductMatcher {
  
  /**
   * Extract SA numbers from application text
   */
  static extractSANumbers(text: string): string[] {
    const saMatches = text.match(/SA-\d+(-X{1,3})?/gi) || [];
    return saMatches.map(sa => sa.toUpperCase().replace(/-X+$/, '-XX'));
  }

  /**
   * Parse rule-based applications like "All Hubbed Catheters"
   */
  static parseApplicationRules(applicationText: string): {
    includeAll?: boolean;
    productType?: string;
    hubbed?: boolean;
    hypotubeProduct?: boolean;
    coated?: boolean;
    dilator?: boolean;
    specificSAs?: string[];
    excludedSAs?: string[];
  } {
    const text = applicationText.toLowerCase();
    const rules: any = {};

    // Parse "All [Type] [Characteristics]"
    if (text.includes('all ')) {
      rules.includeAll = true;
      
      // Product type
      if (text.includes('catheter')) rules.productType = 'Catheter';
      
      // Characteristics
      if (text.includes('hubbed')) rules.hubbed = true;
      if (text.includes('with a hypotube') || text.includes('hypotube')) rules.hypotubeProduct = true;
      if (text.includes('coated')) rules.coated = true;
      if (text.includes('dilator')) rules.dilator = true;
    }

    // Parse specific SA number lists
    const specificSAs = this.extractSANumbers(applicationText);
    if (specificSAs.length > 0 && !text.includes('all ')) {
      rules.specificSAs = specificSAs;
    }

    // Parse exclusions
    if (text.includes('except')) {
      const afterExcept = text.split('except')[1];
      if (afterExcept) {
        const excludedSAs = this.extractSANumbers(afterExcept);
        if (excludedSAs.length > 0) {
          rules.excludedSAs = excludedSAs;
        }
      }
    }

    return rules;
  }

  /**
   * Check if a product matches the parsed rules
   */
  static productMatchesRules(product: any, rules: any): { matches: boolean; matchType: string; confidence: number } {
    // Handle specific SA number lists first (highest confidence)
    if (rules.specificSAs && rules.specificSAs.length > 0) {
      const productSA = product.documentNumber.toUpperCase().replace(/-X+$/, '-XX');
      const isIncluded = rules.specificSAs.some((sa: string) => 
        productSA === sa || productSA.startsWith(sa.replace('-XX', ''))
      );
      
      if (isIncluded) {
        // Check for exclusions
        if (rules.excludedSAs) {
          const isExcluded = rules.excludedSAs.some((excludedSA: string) =>
            productSA === excludedSA || productSA.startsWith(excludedSA.replace('-XX', ''))
          );
          if (isExcluded) {
            return { matches: false, matchType: 'excluded', confidence: 0 };
          }
        }
        return { matches: true, matchType: 'exact_sa_match', confidence: 100 };
      } else {
        return { matches: false, matchType: 'not_in_sa_list', confidence: 0 };
      }
    }

    // Handle rule-based applications like "All Hubbed Catheters"
    if (rules.includeAll) {
      const checks = [];
      
      if (rules.productType && product.productType !== rules.productType) {
        checks.push(false);
      } else if (rules.productType) {
        checks.push(true);
      }

      if (rules.hubbed !== undefined && product.hubbed !== rules.hubbed) {
        checks.push(false);
      } else if (rules.hubbed !== undefined) {
        checks.push(true);
      }

      if (rules.hypotubeProduct !== undefined && product.hypotubeProduct !== rules.hypotubeProduct) {
        checks.push(false);
      } else if (rules.hypotubeProduct !== undefined) {
        checks.push(true);
      }

      if (rules.coated !== undefined && product.coated !== rules.coated) {
        checks.push(false);
      } else if (rules.coated !== undefined) {
        checks.push(true);
      }

      if (rules.dilator !== undefined && product.dilator !== rules.dilator) {
        checks.push(false);
      } else if (rules.dilator !== undefined) {
        checks.push(true);
      }

      const allMatch = checks.length > 0 && checks.every(check => check);
      
      if (allMatch) {
        // Check for exclusions
        if (rules.excludedSAs) {
          const productSA = product.documentNumber.toUpperCase().replace(/-X+$/, '-XX');
          const isExcluded = rules.excludedSAs.some((excludedSA: string) =>
            productSA === excludedSA || productSA.startsWith(excludedSA.replace('-XX', ''))
          );
          if (isExcluded) {
            return { matches: false, matchType: 'excluded', confidence: 0 };
          }
        }
        
        const matchedCriteria = checks.length;
        const confidence = Math.min(90, 60 + (matchedCriteria * 10));
        return { matches: true, matchType: 'rule_based_match', confidence };
      }
    }

    return { matches: false, matchType: 'no_match', confidence: 0 };
  }

  /**
   * Get matching products for a VR section
   */
  static getMatchingProducts(applicationText: string, allProducts: any[]): Array<{
    product: any;
    confidence: number;
    matchType: string;
    reasoning: string;
  }> {
    if (!applicationText || applicationText.trim() === '' || applicationText.trim() === 'Application') {
      return [];
    }

    const rules = this.parseApplicationRules(applicationText);
    const matches: Array<{ product: any; confidence: number; matchType: string; reasoning: string; }> = [];

    console.log(`\n🔍 Smart Matching for: "${applicationText}"`);
    console.log(`📋 Parsed Rules:`, rules);

    for (const product of allProducts) {
      const result = this.productMatchesRules(product, rules);
      
      if (result.matches) {
        const reasoning = this.generateReasoning(result, rules, product);
        matches.push({
          product,
          confidence: result.confidence,
          matchType: result.matchType,
          reasoning
        });
      }
    }

    const sortedMatches = matches.sort((a, b) => b.confidence - a.confidence);
    
    console.log(`✅ Found ${sortedMatches.length} matches:`);
    sortedMatches.slice(0, 3).forEach(match => {
      console.log(`  • ${match.product.documentNumber}: ${match.product.productDescription} (${match.confidence}% - ${match.matchType})`);
    });

    return sortedMatches;
  }

  /**
   * Generate human-readable reasoning for the match
   */
  static generateReasoning(result: any, rules: any, product: any): string {
    const reasons: string[] = [];

    if (result.matchType === 'exact_sa_match') {
      reasons.push(`Exact SA number match: ${product.documentNumber}`);
    } else if (result.matchType === 'rule_based_match') {
      if (rules.productType) reasons.push(`Product type: ${rules.productType}`);
      if (rules.hubbed) reasons.push('Hubbed catheter');
      if (rules.hypotubeProduct) reasons.push('Has hypotube');
      if (rules.coated) reasons.push('Coated product');
      if (rules.dilator) reasons.push('Dilator product');
    }

    if (rules.excludedSAs && rules.excludedSAs.length > 0) {
      reasons.push(`Not excluded (${rules.excludedSAs.join(', ')})`);
    }

    return reasons.join('; ') || 'Matched application criteria';
  }

  /**
   * Debug: Show what rules would be parsed from application text
   */
  static debugParseRules(applicationText: string): void {
    const rules = this.parseApplicationRules(applicationText);
    console.log(`\n🔧 DEBUG: Parsing "${applicationText}"`);
    console.log('📋 Extracted Rules:', JSON.stringify(rules, null, 2));
  }
}