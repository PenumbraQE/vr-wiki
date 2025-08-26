/**
 * Enhanced Application Parser for VR Documents
 * Provides sophisticated parsing of application text to match products accurately
 */

export interface ParsedApplication {
  type: 'specific_product' | 'product_category' | 'characteristic_match' | 'exclusion';
  value: string;
  normalized: string;
  confidence: number;
  matchCriteria?: {
    saNumbers?: string[];
    productTypes?: string[];
    characteristics?: string[];
    exclusions?: string[];
  };
}

export interface ProductMatchResult {
  productId: number;
  documentNumber: string;
  matchType: 'direct_sa_match' | 'category_match' | 'characteristic_match';
  matchValue: string;
  relevanceScore: number;
  reasoning: string;
}

export class EnhancedApplicationParser {
  
  /**
   * Parse application text into structured format
   */
  static parseApplication(applicationText: string): ParsedApplication[] {
    const results: ParsedApplication[] = [];
    
    // Clean up the text
    const cleanText = applicationText.trim();
    
    // 1. Extract specific SA numbers (highest priority)
    const saMatches = this.extractSANumbers(cleanText);
    results.push(...saMatches);
    
    // 2. Extract product categories
    const categoryMatches = this.extractProductCategories(cleanText);
    results.push(...categoryMatches);
    
    // 3. Extract characteristic-based matches
    const characteristicMatches = this.extractCharacteristicMatches(cleanText);
    results.push(...characteristicMatches);
    
    // 4. Extract exclusions
    const exclusions = this.extractExclusions(cleanText);
    results.push(...exclusions);
    
    return results;
  }
  
  /**
   * Extract SA numbers with various patterns
   */
  private static extractSANumbers(text: string): ParsedApplication[] {
    const results: ParsedApplication[] = [];
    
    // Pattern variations: SA-15191-XX, SA-15010, SA-1804/8927/7215-XX, etc.
    const patterns = [
      // Single SA numbers with variations
      /SA-(\d+)(?:-XX(?:X)?)?/g,
      // Multiple SA numbers separated by slashes
      /SA-(\d+(?:\/\d+)*)-XX/g,
      // Complex patterns like SA-1804/8927/7215-XX
      /SA-(\d+(?:\/\d+\/\d+)*-XX)/g
    ];
    
    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const fullMatch = match[0];
        const numberPart = match[1];
        
        // Handle multiple numbers separated by slashes
        if (numberPart.includes('/')) {
          const numbers = numberPart.split('/');
          for (const num of numbers) {
            if (num.includes('-XX')) {
              // Handle cases like "7215-XX"
              const cleanNum = num.replace('-XX', '');
              results.push({
                type: 'specific_product',
                value: `SA-${cleanNum}`,
                normalized: `SA-${cleanNum}`,
                confidence: 95,
                matchCriteria: {
                  saNumbers: [`SA-${cleanNum}`, `SA-${cleanNum}-XX`, `SA-${cleanNum}-XXX`]
                }
              });
            } else {
              results.push({
                type: 'specific_product',
                value: `SA-${num}`,
                normalized: `SA-${num}`,
                confidence: 95,
                matchCriteria: {
                  saNumbers: [`SA-${num}`, `SA-${num}-XX`, `SA-${num}-XXX`]
                }
              });
            }
          }
        } else {
          const baseNumber = numberPart.replace('-XX', '');
          results.push({
            type: 'specific_product',
            value: fullMatch,
            normalized: `SA-${baseNumber}`,
            confidence: 95,
            matchCriteria: {
              saNumbers: [`SA-${baseNumber}`, `SA-${baseNumber}-XX`, `SA-${baseNumber}-XXX`]
            }
          });
        }
      }
    }
    
    return results;
  }
  
  /**
   * Extract product categories
   */
  private static extractProductCategories(text: string): ParsedApplication[] {
    const results: ParsedApplication[] = [];
    const textLower = text.toLowerCase();
    
    const categoryPatterns = [
      {
        pattern: /all hubbed catheters/i,
        type: 'characteristic_match' as const,
        normalized: 'hubbed_catheters',
        confidence: 90,
        characteristics: ['hubbed']
      },
      {
        pattern: /all catheters with.*hypotube/i,
        type: 'characteristic_match' as const,
        normalized: 'hypotube_catheters',
        confidence: 90,
        characteristics: ['hypotubeProduct']
      },
      {
        pattern: /all coated catheters/i,
        type: 'characteristic_match' as const,
        normalized: 'coated_catheters',
        confidence: 90,
        characteristics: ['coated']
      },
      {
        pattern: /dilator.*molded hub/i,
        type: 'characteristic_match' as const,
        normalized: 'molded_hub_dilators',
        confidence: 85,
        characteristics: ['dilator', 'hubbed']
      },
      {
        pattern: /aspiration catheter/i,
        type: 'product_category' as const,
        normalized: 'aspiration_catheter',
        confidence: 85,
        productTypes: ['Aspiration Catheter']
      },
      {
        pattern: /reperfusion catheter/i,
        type: 'product_category' as const,
        normalized: 'reperfusion_catheter',
        confidence: 85,
        productTypes: ['Reperfusion Catheter']
      },
      {
        pattern: /all other products/i,
        type: 'characteristic_match' as const,
        normalized: 'all_products',
        confidence: 50,
        characteristics: []
      }
    ];
    
    for (const categoryPattern of categoryPatterns) {
      if (categoryPattern.pattern.test(text)) {
        results.push({
          type: categoryPattern.type,
          value: categoryPattern.pattern.source,
          normalized: categoryPattern.normalized,
          confidence: categoryPattern.confidence,
          matchCriteria: {
            productTypes: categoryPattern.productTypes,
            characteristics: categoryPattern.characteristics
          }
        });
      }
    }
    
    return results;
  }
  
  /**
   * Extract characteristic-based matches
   */
  private static extractCharacteristicMatches(text: string): ParsedApplication[] {
    const results: ParsedApplication[] = [];
    const textLower = text.toLowerCase();
    
    const characteristicPatterns = [
      {
        keywords: ['hub', 'hubbed'],
        characteristic: 'hubbed',
        confidence: 80
      },
      {
        keywords: ['hypotube', 'hypo tube'],
        characteristic: 'hypotubeProduct',
        confidence: 80
      },
      {
        keywords: ['coated', 'coating', 'hydrophilic'],
        characteristic: 'coated',
        confidence: 80
      },
      {
        keywords: ['dilator'],
        characteristic: 'dilator',
        confidence: 80
      }
    ];
    
    for (const pattern of characteristicPatterns) {
      if (pattern.keywords.some(keyword => textLower.includes(keyword))) {
        results.push({
          type: 'characteristic_match',
          value: pattern.keywords.join(' OR '),
          normalized: pattern.characteristic,
          confidence: pattern.confidence,
          matchCriteria: {
            characteristics: [pattern.characteristic]
          }
        });
      }
    }
    
    return results;
  }
  
  /**
   * Extract exclusions (EXCEPT clauses)
   */
  private static extractExclusions(text: string): ParsedApplication[] {
    const results: ParsedApplication[] = [];
    
    // Look for EXCEPT patterns
    const exceptPattern = /\*\*EXCEPT\*\*\s*(.*?)(?:\)|$)/i;
    const match = exceptPattern.exec(text);
    
    if (match) {
      const exclusionText = match[1];
      const excludedSAs = this.extractSANumbers(exclusionText);
      
      for (const excluded of excludedSAs) {
        results.push({
          type: 'exclusion',
          value: excluded.value,
          normalized: excluded.normalized,
          confidence: 95,
          matchCriteria: {
            exclusions: excluded.matchCriteria?.saNumbers || []
          }
        });
      }
    }
    
    return results;
  }
  
  /**
   * Match products based on parsed applications
   */
  static async matchProducts(
    parsedApplications: ParsedApplication[],
    allProducts: any[]
  ): Promise<ProductMatchResult[]> {
    const results: ProductMatchResult[] = [];
    const seenProductIds = new Set<number>();
    
    // Sort by confidence (highest first)
    const sortedApplications = parsedApplications.sort((a, b) => b.confidence - a.confidence);
    
    for (const app of sortedApplications) {
      const matches = await this.findMatchingProducts(app, allProducts);
      
      for (const match of matches) {
        // Avoid duplicate products
        if (!seenProductIds.has(match.productId)) {
          results.push(match);
          seenProductIds.add(match.productId);
        }
      }
    }
    
    return results;
  }
  
  /**
   * Find products matching a specific parsed application
   */
  private static async findMatchingProducts(
    parsedApp: ParsedApplication,
    allProducts: any[]
  ): Promise<ProductMatchResult[]> {
    const results: ProductMatchResult[] = [];
    
    switch (parsedApp.type) {
      case 'specific_product':
        return this.findDirectSAMatches(parsedApp, allProducts);
        
      case 'product_category':
        return this.findCategoryMatches(parsedApp, allProducts);
        
      case 'characteristic_match':
        return this.findCharacteristicMatches(parsedApp, allProducts);
        
      case 'exclusion':
        // Exclusions are handled separately
        return [];
        
      default:
        return [];
    }
  }
  
  /**
   * Find direct SA number matches
   */
  private static findDirectSAMatches(
    parsedApp: ParsedApplication,
    allProducts: any[]
  ): ProductMatchResult[] {
    const results: ProductMatchResult[] = [];
    const saNumbers = parsedApp.matchCriteria?.saNumbers || [];
    
    for (const product of allProducts) {
      if (saNumbers.includes(product.documentNumber)) {
        results.push({
          productId: product.id,
          documentNumber: product.documentNumber,
          matchType: 'direct_sa_match',
          matchValue: product.documentNumber,
          relevanceScore: 95,
          reasoning: `Direct SA number match: ${product.documentNumber}`
        });
      }
    }
    
    return results;
  }
  
  /**
   * Find category-based matches
   */
  private static findCategoryMatches(
    parsedApp: ParsedApplication,
    allProducts: any[]
  ): ProductMatchResult[] {
    const results: ProductMatchResult[] = [];
    const productTypes = parsedApp.matchCriteria?.productTypes || [];
    
    for (const product of allProducts) {
      if (productTypes.includes(product.productType)) {
        results.push({
          productId: product.id,
          documentNumber: product.documentNumber,
          matchType: 'category_match',
          matchValue: product.productType,
          relevanceScore: 80,
          reasoning: `Product type match: ${product.productType}`
        });
      }
    }
    
    return results;
  }
  
  /**
   * Find characteristic-based matches
   */
  private static findCharacteristicMatches(
    parsedApp: ParsedApplication,
    allProducts: any[]
  ): ProductMatchResult[] {
    const results: ProductMatchResult[] = [];
    const characteristics = parsedApp.matchCriteria?.characteristics || [];
    
    for (const product of allProducts) {
      let matches = 0;
      let matchedCharacteristics: string[] = [];
      
      for (const characteristic of characteristics) {
        switch (characteristic) {
          case 'hubbed':
            if (product.hubbed) {
              matches++;
              matchedCharacteristics.push('hubbed');
            }
            break;
          case 'hypotubeProduct':
            if (product.hypotubeProduct) {
              matches++;
              matchedCharacteristics.push('hypotube');
            }
            break;
          case 'coated':
            if (product.coated) {
              matches++;
              matchedCharacteristics.push('coated');
            }
            break;
          case 'dilator':
            if (product.dilator) {
              matches++;
              matchedCharacteristics.push('dilator');
            }
            break;
        }
      }
      
      // If all characteristics match (or if it's "all products")
      if (matches === characteristics.length || characteristics.length === 0) {
        const relevanceScore = characteristics.length === 0 ? 50 : Math.min(90, 60 + (matches * 10));
        
        results.push({
          productId: product.id,
          documentNumber: product.documentNumber,
          matchType: 'characteristic_match',
          matchValue: matchedCharacteristics.join(', ') || 'all products',
          relevanceScore,
          reasoning: `Characteristic match: ${matchedCharacteristics.join(', ') || 'applies to all products'}`
        });
      }
    }
    
    return results;
  }
  
  /**
   * Apply exclusions to filter out unwanted products
   */
  static applyExclusions(
    matches: ProductMatchResult[],
    exclusions: ParsedApplication[]
  ): ProductMatchResult[] {
    const excludedSANumbers = new Set<string>();
    
    // Collect all excluded SA numbers
    for (const exclusion of exclusions) {
      if (exclusion.type === 'exclusion' && exclusion.matchCriteria?.exclusions) {
        for (const excluded of exclusion.matchCriteria.exclusions) {
          excludedSANumbers.add(excluded);
        }
      }
    }
    
    // Filter out excluded products
    return matches.filter(match => !excludedSANumbers.has(match.documentNumber));
  }
}