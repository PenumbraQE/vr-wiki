import fs from 'fs';
import { db } from './db';
import { vrSections, vrDocuments } from '../shared/schema';
import { eq } from 'drizzle-orm';

interface DefectInfo {
  issue?: string;
  standard?: string;
  rationale?: string;
  application?: string;
  minimum_acceptable?: string;
}

interface ImageData {
  src: string;
  alt: string;
  label?: string;
}

interface ExtractedSection {
  id: string;
  title: string;
  scrap_code?: string;
  page_reference: string;
  table_index: number;
  images: ImageData[];
  defect_info: DefectInfo;
  text_content?: string;
}

interface ExtractionData {
  sections: { [key: string]: ExtractedSection };
  metadata: {
    extraction_date: string;
    document_title: string;
    total_sections: number;
    total_images: number;
  };
}

async function migrateVRData() {
  console.log('🚀 Starting VR data migration with rich defect information...');
  
  // Load table-by-table extraction (VR-2261)
  const extractionPath = './extraction/table_by_table_extraction.json';
  const rawData = fs.readFileSync(extractionPath, 'utf8');
  const data: ExtractionData = JSON.parse(rawData);
  
  console.log(`📊 Processing ${Object.keys(data.sections).length} sections from extraction...`);
  
  // Ensure VR-2261 document exists
  let vrDocument = await db.query.vrDocuments.findFirst({
    where: eq(vrDocuments.vrNumber, 'VR-2261')
  });
  
  if (!vrDocument) {
    const [newDoc] = await db.insert(vrDocuments).values({
      vrNumber: 'VR-2261',
      revision: 'CQ',
      title: data.metadata.document_title || 'Visual Reference Standards',
      purpose: 'Comprehensive defect identification and categorization standards',
      scope: 'All catheter and medical device manufacturing quality control',
      createdAt: new Date().toISOString(),
      uploadedAt: new Date().toISOString()
    }).returning();
    vrDocument = newDoc;
  }
  
  let sectionsUpdated = 0;
  let sectionsWithIssues = 0;
  let sectionsWithStandards = 0;
  let sectionsWithRationale = 0;
  
  for (const [sectionId, section] of Object.entries(data.sections)) {
    try {
      const defectInfo = section.defect_info || {};
      const hasRichData = defectInfo.issue || defectInfo.standard || defectInfo.rationale;
      
      // Categorize images properly
      const acceptImages: ImageData[] = [];
      const rejectImages: ImageData[] = [];
      
      for (const image of section.images || []) {
        const label = (image.label || '').toUpperCase();
        const alt = (image.alt || '').toUpperCase();
        
        if (label.includes('REJECT') || alt.includes('REJECT')) {
          rejectImages.push(image);
        } else {
          acceptImages.push(image);
        }
      }
      
      // Update the section with rich defect information
      const updateData = {
        issue: defectInfo.issue || null,
        standard: defectInfo.standard || null,
        minimumAcceptable: defectInfo.minimum_acceptable || null,
        rationale: defectInfo.rationale || null,
        application: defectInfo.application || section.defect_info?.application || null,
        acceptImages: acceptImages.length > 0 ? JSON.stringify(acceptImages) : null,
        rejectImages: rejectImages.length > 0 ? JSON.stringify(rejectImages) : null
      };
      
      await db.update(vrSections)
        .set(updateData)
        .where(eq(vrSections.sectionId, sectionId));
      
      sectionsUpdated++;
      if (defectInfo.issue) sectionsWithIssues++;
      if (defectInfo.standard) sectionsWithStandards++;
      if (defectInfo.rationale) sectionsWithRationale++;
      
      if (hasRichData) {
        console.log(`✅ ${sectionId}: ${section.title}`);
        console.log(`   Issue: ${defectInfo.issue ? 'YES' : 'NO'}`);
        console.log(`   Standard: ${defectInfo.standard ? 'YES' : 'NO'}`);
        console.log(`   Rationale: ${defectInfo.rationale ? 'YES' : 'NO'}`);
        console.log(`   Images: ${acceptImages.length} ACCEPT, ${rejectImages.length} REJECT`);
      }
      
    } catch (error) {
      console.error(`❌ Failed to update section ${sectionId}:`, error);
    }
  }
  
  console.log('\n📈 MIGRATION SUMMARY:');
  console.log(`✅ Sections updated: ${sectionsUpdated}`);
  console.log(`📝 Sections with Issue: ${sectionsWithIssues}`);
  console.log(`📏 Sections with Standard: ${sectionsWithStandards}`);
  console.log(`🧠 Sections with Rationale: ${sectionsWithRationale}`);
  
  // Verify migration success
  const verification = await db.execute(`
    SELECT 
      COUNT(*) as total_sections,
      COUNT(CASE WHEN issue IS NOT NULL AND issue != '' THEN 1 END) as sections_with_issue,
      COUNT(CASE WHEN standard IS NOT NULL AND standard != '' THEN 1 END) as sections_with_standard,
      COUNT(CASE WHEN rationale IS NOT NULL AND rationale != '' THEN 1 END) as sections_with_rationale,
      COUNT(CASE WHEN accept_images IS NOT NULL THEN 1 END) as sections_with_accept_images,
      COUNT(CASE WHEN reject_images IS NOT NULL THEN 1 END) as sections_with_reject_images
    FROM vr_sections
  `);
  
  const stats = verification.rows[0] as any;
  console.log('\n🔍 DATABASE VERIFICATION:');
  console.log(`📊 Total sections: ${stats.total_sections}`);
  console.log(`📝 With Issue: ${stats.sections_with_issue}`);
  console.log(`📏 With Standard: ${stats.sections_with_standard}`);
  console.log(`🧠 With Rationale: ${stats.sections_with_rationale}`);
  console.log(`✅ With Accept Images: ${stats.sections_with_accept_images}`);
  console.log(`❌ With Reject Images: ${stats.sections_with_reject_images}`);
  
  console.log('\n🎉 VR Data Migration Complete!');
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  migrateVRData().catch(console.error);
}

export { migrateVRData };