/**
 * Simple semantic matcher that does exactly what VR applications say
 * No artificial confidence scores, no hacky values
 */
export class SimpleSemanticMatcher {
  /**
   * Match products to VR application - just do what the text says
   */
  static matchProducts(applicationText: string, allProducts: any[]): any[] {
    const app = applicationText.toLowerCase().trim();
    
    // VR-2262: "All Hubbed Catheters" 
    if (app.includes('all hubbed catheters')) {
      return allProducts.filter(product => 
        product.hubbed === true && product.productType === 'Catheter'
      );
    }
    
    // VR-29053: "All Penumbra catheters with glue on hubs"
    if (app.includes('penumbra') && app.includes('glue')) {
      return allProducts.filter(product => {
        const isPenumbra = product.productDescription.toLowerCase().includes('penumbra');
        const hasGlue = product.hubType?.toLowerCase().includes('glue');
        const isCatheter = product.productType === 'Catheter';
        return isPenumbra && hasGlue && isCatheter;
      });
    }
    
    // VR-2261: "All Catheters EXCEPT SA-8927"
    if (app.includes('all catheters') && app.includes('except')) {
      const excludedSA = app.match(/sa-\d+/gi) || [];
      return allProducts.filter(product => {
        const isCatheter = product.productType === 'Catheter';
        const isExcluded = excludedSA.some(sa => product.documentNumber.includes(sa.toUpperCase()));
        return isCatheter && !isExcluded;
      });
    }
    
    // VR-2261: "All Hydrophilic-Coated Catheters"
    if (app.includes('hydrophilic') || (app.includes('coated') && app.includes('catheters'))) {
      return allProducts.filter(product => 
        product.coated === true && product.productType === 'Catheter'
      );
    }
    
    // VR-2261: Specific SA numbers like "Neuron MAX 088/CAT8/CATD/INHALE (SA-3410-XX/20820-XX)"
    const specificSA = app.match(/sa-\d+-?x*/gi);
    if (specificSA && specificSA.length > 0) {
      return allProducts.filter(product => 
        specificSA.some(sa => product.documentNumber.includes(sa.toUpperCase().replace('X', '')))
      );
    }
    
    // General "All Catheters" (without exclusions)
    if (app.includes('all catheters') && !app.includes('except')) {
      return allProducts.filter(product => product.productType === 'Catheter');
    }
    
    return [];
  }
  
  /**
   * Generate simple reasoning for why a product matches
   */
  static explainMatch(applicationText: string, product: any): string {
    const app = applicationText.toLowerCase().trim();
    
    if (app.includes('all hubbed catheters')) {
      return `Matches "All Hubbed Catheters" - product is hubbed and catheter type`;
    }
    
    if (app.includes('penumbra') && app.includes('glue')) {
      return `Matches "Penumbra catheters with glue" - contains Penumbra and glue hub`;
    }
    
    if (app.includes('hydrophilic') || (app.includes('coated') && app.includes('catheters'))) {
      return `Matches "Hydrophilic-Coated Catheters" - product is coated catheter`;
    }
    
    if (app.includes('except')) {
      return `Matches "All Catheters EXCEPT..." - catheter not in exclusion list`;
    }
    
    const specificSA = app.match(/sa-\d+-?x*/gi);
    if (specificSA) {
      return `Matches specific SA number requirement - ${specificSA.join(', ')}`;
    }
    
    return `Matches application criteria`;
  }
}