import fs from 'fs';
import { db } from './db';
import { vrSections } from '../shared/schema';
import { eq } from 'drizzle-orm';

interface ImageData {
  src: string;
  alt: string;
  label?: string;
}

interface SectionData {
  id: string;
  title: string;
  scrap_code?: string | null;
  page_reference: string;
  table_index: number;
  images: ImageData[];
}

interface ExtractionData {
  sections: { [key: string]: SectionData };
}

async function categorizeImages() {
  console.log('Loading extraction data...');
  
  const extractionPath = './extraction/table_by_table_extraction.json';
  const rawData = fs.readFileSync(extractionPath, 'utf8');
  const data: ExtractionData = JSON.parse(rawData);
  
  console.log(`Processing ${Object.keys(data.sections).length} sections...`);
  
  for (const [sectionId, section] of Object.entries(data.sections)) {
    if (!section.images || section.images.length === 0) continue;
    
    console.log(`\n=== Processing: ${sectionId} ===`);
    console.log(`Title: ${section.title}`);
    console.log(`Images: ${section.images.length}`);
    
    const acceptImages: ImageData[] = [];
    const rejectImages: ImageData[] = [];
    
    // Categorize images based on the document structure patterns
    for (const image of section.images) {
      const label = image.label?.toUpperCase() || '';
      const alt = image.alt?.toUpperCase() || '';
      
      // Method 1: Direct label detection
      if (label.includes('REJECT') || alt.includes('REJECT')) {
        rejectImages.push(image);
        continue;
      }
      
      if (label.includes('ACCEPT') || alt.includes('ACCEPT')) {
        acceptImages.push(image);
        continue;
      }
      
      // Method 2: Special cases based on document analysis
      // For VR-2261, certain defect codes have both ACCEPT and REJECT versions
      const isRejectSection = shouldBeRejectImage(sectionId, section, image);
      if (isRejectSection) {
        rejectImages.push(image);
      } else {
        acceptImages.push(image);
      }
    }
    
    console.log(`  ACCEPT: ${acceptImages.length}, REJECT: ${rejectImages.length}`);
    
    // Update database with proper categorization
    try {
      const acceptImageData = acceptImages.length > 0 ? JSON.stringify(acceptImages) : null;
      const rejectImageData = rejectImages.length > 0 ? JSON.stringify(rejectImages) : null;
      
      await db.update(vrSections)
        .set({
          acceptImages: acceptImageData,
          rejectImages: rejectImageData
        })
        .where(eq(vrSections.sectionId, sectionId));
        
      console.log(`  ✓ Updated database for ${sectionId}`);
    } catch (error) {
      console.error(`  ✗ Failed to update ${sectionId}:`, error);
    }
  }
  
  console.log('\n=== CATEGORIZATION COMPLETE ===');
  
  // Summary report
  const summary = await db.query.vrSections.findMany({
    columns: {
      sectionId: true,
      title: true,
      acceptImages: true,
      rejectImages: true
    }
  });
  
  let totalAccept = 0;
  let totalReject = 0;
  let sectionsWithBoth = 0;
  
  for (const section of summary) {
    const acceptCount = section.acceptImages ? JSON.parse(section.acceptImages).length : 0;
    const rejectCount = section.rejectImages ? JSON.parse(section.rejectImages).length : 0;
    
    totalAccept += acceptCount;
    totalReject += rejectCount;
    
    if (acceptCount > 0 && rejectCount > 0) {
      sectionsWithBoth++;
      console.log(`${section.sectionId}: ACCEPT=${acceptCount}, REJECT=${rejectCount}`);
    }
  }
  
  console.log(`\nFINAL SUMMARY:`);
  console.log(`Total ACCEPT images: ${totalAccept}`);
  console.log(`Total REJECT images: ${totalReject}`);
  console.log(`Sections with both ACCEPT & REJECT: ${sectionsWithBoth}`);
}

function shouldBeRejectImage(sectionId: string, section: SectionData, image: ImageData): boolean {
  // This function implements the logic to determine if an image should be REJECT
  // based on document structure analysis
  
  // VR-2261 special cases (based on document analysis)
  if (sectionId.includes('101-exposed-coil-braid')) {
    // Code 101: Generally REJECT except for SA-8927
    // Need more sophisticated logic here based on application field
    return section.scrap_code === '101';
  }
  
  if (sectionId.includes('201-rough-transition')) {
    // Code 201: Has both ACCEPT and REJECT versions depending on application
    // This is complex - VR-2261 has 3 different 201 sections with different rules
    return section.scrap_code === '201' && !section.title.includes('ACCEPT');
  }
  
  // VR-2262 uses table structure with REFERENCE/ACCEPT/REJECT columns
  if (sectionId.startsWith('vr2262_')) {
    // Most VR-2262 sections are ACCEPT unless explicitly marked
    return false; // For now, assume all are ACCEPT until we can parse table structure
  }
  
  // VR-29053 hub-related defects
  if (sectionId.startsWith('vr29053_')) {
    // These are generally REJECT based on scrap codes
    return section.scrap_code !== null && section.scrap_code !== 'None';
  }
  
  // Default: sections with scrap codes are generally for REJECT examples
  // But this is oversimplified - many sections show ACCEPT examples of defects
  return false; // Conservative approach - assume ACCEPT unless clearly REJECT
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  categorizeImages().catch(console.error);
}

export { categorizeImages };