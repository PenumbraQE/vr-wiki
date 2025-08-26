import { readFileSync } from "fs";
import { db } from "./db";
import { 
  enhancedVRDocuments, 
  enhancedVRSections,
  enhancedVRProductAssociations,
  productMaster
} from "../shared/schema";
import { eq, like, or, and } from "drizzle-orm";

interface UnifiedVRExtraction {
  vr_number: string;
  revision: string;
  title: string;
  sections: UnifiedVRSection[];
  extraction_date: string;
  total_sections: number;
  total_images: number;
  image_categories: {
    ACCEPT: number;
    REJECT: number;
    REFERENCE: number;
    UNKNOWN: number;
  };
}

interface UnifiedVRSection {
  sectionId: string;
  title: string;
  scrap_code?: string;
  page: string;
  issue: string;
  standard: string;
  minimum_acceptable: string;
  rationale: string;
  application: string;
  images: UnifiedImage[];
}

interface UnifiedImage {
  src: string;
  filename: string;
  format: string;
  size: number;
  category: 'ACCEPT' | 'REJECT' | 'REFERENCE' | 'UNKNOWN';
  row: number;
  column: number;
  scrap_code?: string;
}

/**
 * Load unified VR extraction data into database
 */
export async function loadUnifiedVRData(filePath: string) {
  try {
    console.log(`Loading unified VR data from ${filePath}...`);
    
    // Read and parse the extraction file
    const fileContent = readFileSync(filePath, 'utf-8');
    const vrData: UnifiedVRExtraction = JSON.parse(fileContent);
    
    console.log(`Processing VR-${vrData.vr_number}: ${vrData.total_sections} sections, ${vrData.total_images} images`);
    
    // Insert or update VR document
    const documentData = {
      vrNumber: `VR-${vrData.vr_number}`,
      revision: vrData.revision,
      title: vrData.title,
      documentType: getDocumentType(vrData.vr_number),
      scope: getDocumentScope(vrData.vr_number),
      createdAt: new Date().toISOString()
    };
    
    // Check if document already exists
    const existingDoc = await db
      .select()
      .from(enhancedVRDocuments)
      .where(eq(enhancedVRDocuments.vrNumber, documentData.vrNumber))
      .limit(1);
    
    let documentId: number;
    
    if (existingDoc.length > 0) {
      // Update existing document
      await db
        .update(enhancedVRDocuments)
        .set(documentData)
        .where(eq(enhancedVRDocuments.vrNumber, documentData.vrNumber));
      
      documentId = existingDoc[0].id;
      console.log(`Updated existing document: ${documentData.vrNumber}`);
      
      // Delete existing sections for this document to replace with new data
      await db
        .delete(enhancedVRSections)
        .where(eq(enhancedVRSections.documentId, documentId));
      
    } else {
      // Insert new document
      const insertResult = await db
        .insert(enhancedVRDocuments)
        .values(documentData)
        .returning({ id: enhancedVRDocuments.id });
      
      documentId = insertResult[0].id;
      console.log(`Created new document: ${documentData.vrNumber}`);
    }
    
    // Process and insert sections
    let sectionsInserted = 0;
    let imagesProcessed = 0;
    
    for (const section of vrData.sections) {
      try {
        // Parse applications for product matching
        const parsedApplications = parseApplications(section.application);
        
        // Categorize images
        const { referenceImages, acceptImages, rejectImages } = categorizeImages(section.images);
        
        // Determine severity level based on scrap code
        const severityLevel = getSeverityLevel(section.scrap_code);
        
        // Determine defect category
        const defectCategory = getDefectCategory(section.scrap_code, section.title);
        
        const sectionData = {
          documentId,
          sectionId: section.sectionId,
          defectCode: section.scrap_code || null,
          scrapCode: section.scrap_code || null,
          pageNumber: parseInt(section.page) || 0,
          title: section.title,
          defectCategory,
          severityLevel,
          rawApplication: section.application || '',
          parsedApplications: parsedApplications.length > 0 ? JSON.stringify(parsedApplications) : null,
          issue: section.issue || '',
          standard: section.standard || '',
          minimumAcceptable: section.minimum_acceptable || '',
          rationale: section.rationale || '',
          referenceImages: referenceImages.length > 0 ? JSON.stringify(referenceImages) : null,
          acceptImages: acceptImages.length > 0 ? JSON.stringify(acceptImages) : null,
          rejectImages: rejectImages.length > 0 ? JSON.stringify(rejectImages) : null,
          extractionConfidence: 100,
          lastUpdated: new Date().toISOString()
        };
        
        const insertResult = await db.insert(enhancedVRSections).values(sectionData).returning({ id: enhancedVRSections.id });
        const vrSectionId = insertResult[0].id;
        
        sectionsInserted++;
        imagesProcessed += section.images.length;
        
        // Create product associations if we have parsed applications
        if (parsedApplications.length > 0) {
          await createProductAssociations(vrSectionId, section.sectionId, parsedApplications);
        }
        
      } catch (sectionError) {
        console.error(`Error processing section ${section.sectionId}:`, sectionError);
      }
    }
    
    console.log(`Successfully loaded VR-${vrData.vr_number}:`);
    console.log(`  - ${sectionsInserted} sections inserted`);
    console.log(`  - ${imagesProcessed} images processed`);
    console.log(`  - Image categories: ACCEPT=${vrData.image_categories.ACCEPT}, REJECT=${vrData.image_categories.REJECT}, REFERENCE=${vrData.image_categories.REFERENCE}`);
    
    return {
      success: true,
      document: documentData.vrNumber,
      sections: sectionsInserted,
      images: imagesProcessed
    };
    
  } catch (error) {
    console.error(`Error loading unified VR data from ${filePath}:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error)
    };
  }
}

/**
 * Parse application text into structured format
 */
function parseApplications(applicationText: string): Array<{
  type: 'specific_product' | 'product_category' | 'characteristic_match' | 'exclusion';
  value: string;
  normalized: string;
  confidence: number;
}> {
  if (!applicationText || applicationText.trim() === '') {
    return [];
  }
  
  const applications = [];
  const text = applicationText.toLowerCase();
  
  // Check for universal applications
  if (text.includes('all hubbed catheters') || text.includes('all penumbra catheters')) {
    applications.push({
      type: 'product_category' as const,
      value: applicationText.trim(),
      normalized: text.includes('hubbed') ? 'hubbed_catheters' : 'glue_on_hub_catheters',
      confidence: 0.95
    });
  }
  
  // Check for specific product patterns
  const productPatterns = [
    /SA-\d{4,5}/g,  // Product codes like SA-10420
    /\b\w+\s+catheter\b/g,  // Product names with catheter
    /\b\w+\s+hub\b/g  // Product names with hub
  ];
  
  for (const pattern of productPatterns) {
    const matches = applicationText.match(pattern);
    if (matches) {
      for (const match of matches) {
        applications.push({
          type: 'specific_product' as const,
          value: match.trim(),
          normalized: match.toLowerCase().trim(),
          confidence: 0.8
        });
      }
    }
  }
  
  // If no specific matches, create a generic entry
  if (applications.length === 0) {
    applications.push({
      type: 'characteristic_match' as const,
      value: applicationText.trim(),
      normalized: applicationText.toLowerCase().trim(),
      confidence: 0.6
    });
  }
  
  return applications;
}

/**
 * Categorize images by their category field
 */
function categorizeImages(images: UnifiedImage[]) {
  const referenceImages = [];
  const acceptImages = [];
  const rejectImages = [];
  
  for (const image of images) {
    const imageData = {
      src: image.src,
      alt: `${image.category} image`,
      label: `${image.category} - ${image.filename}`,
      type: image.format
    };
    
    switch (image.category) {
      case 'REFERENCE':
        referenceImages.push(imageData);
        break;
      case 'ACCEPT':
        acceptImages.push({
          ...imageData,
          criteria: 'Acceptable per standards'
        });
        break;
      case 'REJECT':
        rejectImages.push({
          ...imageData,
          defect_type: image.scrap_code || 'unknown'
        });
        break;
      default:
        // Default unknown images to reference
        referenceImages.push(imageData);
        break;
    }
  }
  
  return { referenceImages, acceptImages, rejectImages };
}

/**
 * Get document type based on VR number
 */
function getDocumentType(vrNumber: string): string {
  switch (vrNumber) {
    case '2262':
      return 'Hub Issues';
    case '29053':
      return 'Glue-on-Hub Issues';
    default:
      return 'Visual Reference';
  }
}

/**
 * Get document scope based on VR number
 */
function getDocumentScope(vrNumber: string): string {
  switch (vrNumber) {
    case '2262':
      return 'Injection molded hub defects and quality standards';
    case '29053':
      return 'Glue-on hub defects and assembly quality standards';
    default:
      return 'Visual reference standards and quality control';
  }
}

/**
 * Get severity level based on scrap code
 */
function getSeverityLevel(scrapCode?: string): number {
  if (!scrapCode) return 1; // Reference only
  
  const code = parseInt(scrapCode);
  
  // Critical defects that must be rejected
  if ([302, 304, 310, 311, 318, 319].includes(code)) {
    return 4;
  }
  
  // Major defects with strict criteria
  if ([303, 306, 307, 313, 314, 315].includes(code)) {
    return 3;
  }
  
  // Minor defects with some acceptance criteria
  if ([308, 309, 316, 317, 320].includes(code)) {
    return 2;
  }
  
  return 1; // Default
}

/**
 * Get defect category based on code and title
 */
function getDefectCategory(scrapCode?: string, title?: string): string {
  if (!scrapCode) return 'Reference';
  
  const code = parseInt(scrapCode);
  const titleLower = (title || '').toLowerCase();
  
  if (code >= 302 && code <= 307) {
    if (titleLower.includes('crack') || titleLower.includes('void') || titleLower.includes('bubble')) {
      return 'Structural Integrity';
    }
    return 'Hub Material Issues';
  }
  
  if (code >= 308 && code <= 315) {
    if (titleLower.includes('flash') || titleLower.includes('particulate')) {
      return 'Surface Quality';
    }
    if (titleLower.includes('delamination')) {
      return 'Bond Quality';
    }
    return 'Manufacturing Defects';
  }
  
  if (code >= 316 && code <= 320) {
    return 'Glue Assembly Issues';
  }
  
  return 'Quality Control';
}

/**
 * Create product associations based on parsed applications
 */
async function createProductAssociations(vrSectionId: number, sectionId: string, parsedApplications: any[]) {
  try {
    console.log(`Creating product associations for ${sectionId}...`);
    
    // Load all product master data for matching
    const allProducts = await db.select().from(productMaster);
    console.log(`Found ${allProducts.length} products in master list`);
    
    let associationsCreated = 0;
    
    for (const app of parsedApplications) {
      const matchingProducts = findMatchingProducts(allProducts, app);
      
      for (const match of matchingProducts) {
        try {
          await db.insert(enhancedVRProductAssociations).values({
            vrSectionId,
            productId: match.product.id,
            matchType: match.matchType,
            matchValue: match.matchValue,
            relevanceScore: Math.round(match.confidence * 100),
            confidenceLevel: Math.round(match.confidence * 100),
            reasoning: match.reasoning,
            notes: `Matched via: ${match.matchType}`,
            isValidated: false,
            createdAt: new Date().toISOString()
          });
          associationsCreated++;
          
        } catch (insertError) {
          console.error(`Error inserting association for ${match.product.documentNumber}:`, insertError);
        }
      }
    }
    
    console.log(`Created ${associationsCreated} product associations for ${sectionId}`);
    
  } catch (error) {
    console.error(`Error creating product associations for ${sectionId}:`, error);
  }
}

/**
 * Find matching products using fuzzy matching logic
 */
function findMatchingProducts(allProducts: any[], application: any): Array<{
  product: any;
  matchType: string;
  matchValue: string;
  confidence: number;
  reasoning: string;
}> {
  const matches = [];
  const appValue = application.value.toLowerCase();
  const appNormalized = application.normalized.toLowerCase();
  
  for (const product of allProducts) {
    const productNumber = product.documentNumber?.toLowerCase() || '';
    const productDesc = product.productDescription?.toLowerCase() || '';
    const productType = product.productType?.toLowerCase() || '';
    const hubType = product.hubType?.toLowerCase() || '';
    
    // Direct SA number match (highest confidence)
    if (appValue.includes('sa-') || appNormalized.includes('sa-')) {
      const saPattern = /sa-[\d-x]+/g;
      const appSA = appValue.match(saPattern) || appNormalized.match(saPattern);
      if (appSA) {
        for (const sa of appSA) {
          if (productNumber.includes(sa.replace(/[^sa0-9-]/g, ''))) {
            matches.push({
              product,
              matchType: 'direct_sa_match',
              matchValue: sa,
              confidence: 0.95,
              reasoning: `Direct SA number match: ${sa}`
            });
          }
        }
      }
    }
    
    // Hub type matching (VR-2262 and VR-29053 are hub-related)
    if (application.type === 'product_category') {
      if (appNormalized.includes('hubbed') && product.hubbed) {
        let confidence = 0.8;
        let matchType = 'category_match';
        let reasoning = 'Matches hubbed catheter category';
        
        // Higher confidence for specific hub types
        if ((appNormalized.includes('injection molded') || appNormalized.includes('smc')) && 
            hubType.includes('injection molded')) {
          confidence = 0.85;
          matchType = 'hub_type_match';
          reasoning = 'Matches injection molded hub type';
        }
        
        if (appNormalized.includes('glue') && hubType.includes('glue')) {
          confidence = 0.85;
          matchType = 'hub_type_match';
          reasoning = 'Matches glue-on hub type';
        }
        
        matches.push({
          product,
          matchType,
          matchValue: application.value,
          confidence,
          reasoning
        });
      }
      
      // Catheter type matching
      if (appNormalized.includes('catheter') && productType.includes('catheter')) {
        matches.push({
          product,
          matchType: 'product_type_match',
          matchValue: application.value,
          confidence: 0.7,
          reasoning: 'Matches catheter product type'
        });
      }
    }
    
    // Product description keyword matching (lower confidence)
    const keywords = [
      'aspiration', 'delivery', 'select', 'neuron', 'benchmark', 
      'coronary', 'lightning', 'penumbra'
    ];
    
    for (const keyword of keywords) {
      if (appNormalized.includes(keyword) && 
          (productDesc.includes(keyword) || productNumber.includes(keyword))) {
        matches.push({
          product,
          matchType: 'keyword_match',
          matchValue: keyword,
          confidence: 0.6,
          reasoning: `Keyword match: ${keyword}`
        });
        break; // Only one keyword match per product
      }
    }
    
    // Coating application matching (for coated products)
    if (product.coated && appNormalized.includes('coat')) {
      matches.push({
        product,
        matchType: 'characteristic_match',
        matchValue: 'coated',
        confidence: 0.65,
        reasoning: 'Matches coated product characteristic'
      });
    }
    
    // Dilator matching
    if (product.dilator && appNormalized.includes('dilator')) {
      matches.push({
        product,
        matchType: 'characteristic_match',
        matchValue: 'dilator',
        confidence: 0.75,
        reasoning: 'Matches dilator product characteristic'
      });
    }
  }
  
  // Remove duplicates and sort by confidence
  const uniqueMatches = new Map();
  for (const match of matches) {
    const key = `${match.product.id}-${match.matchType}`;
    if (!uniqueMatches.has(key) || uniqueMatches.get(key).confidence < match.confidence) {
      uniqueMatches.set(key, match);
    }
  }
  
  return Array.from(uniqueMatches.values())
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 10); // Limit to top 10 matches per application
}

/**
 * Load both VR-2262 and VR-29053 data
 */
export async function loadAllUnifiedVRData() {
  console.log('Loading all unified VR data...');
  
  // First, load product master if it's not already loaded
  const productCount = await db.select().from(productMaster).limit(1);
  if (productCount.length === 0) {
    console.log('Product master not found, loading from CSV...');
    const { loadProductMaster } = await import('./load-product-master');
    await loadProductMaster('attached_assets/Product Master List(Full Product List)_1755022799480.csv');
  } else {
    console.log('Product master already loaded');
  }
  
  const results = [];
  
  // Load VR-2262
  const vr2262Result = await loadUnifiedVRData('server/extraction/final_vr_2262_extraction.json');
  results.push({ vr: '2262', ...vr2262Result });
  
  // Load VR-29053
  const vr29053Result = await loadUnifiedVRData('server/extraction/final_vr_29053_extraction.json');
  results.push({ vr: '29053', ...vr29053Result });
  
  console.log('\nUnified VR Data Loading Summary:');
  for (const result of results) {
    if (result.success) {
      console.log(`✓ VR-${result.vr}: ${result.sections} sections, ${result.images} images`);
    } else {
      console.log(`✗ VR-${result.vr}: Failed - ${result.error}`);
    }
  }
  
  return results;
}

// If run directly, load all data
if (import.meta.url === `file://${process.argv[1]}`) {
  loadAllUnifiedVRData()
    .then(() => {
      console.log('Unified VR data loading completed');
      process.exit(0);
    })
    .catch(error => {
      console.error('Error loading unified VR data:', error);
      process.exit(1);
    });
}