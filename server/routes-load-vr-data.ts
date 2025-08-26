import type { Express } from "express";
import { storage } from "./storage";
import { readFile } from "fs/promises";
import { join } from "path";
import { cwd } from "process";

export function registerLoadVRDataRoutes(app: Express) {
  
  // Load comprehensive VR data from extraction files
  app.post('/api/vr/load-comprehensive-data', async (req, res) => {
    try {
      console.log('Loading comprehensive VR data from extraction files...');
      
      // Load VR-2262 data (18 sections, 100 images)
      const vr2262Path = join(cwd(), 'server', 'extraction', 'full_vr_2262_extraction.json');
      const vr2262Data = JSON.parse(await readFile(vr2262Path, 'utf-8'));
      
      // Load VR-29053 data (10 sections, 17 images)
      const vr29053Path = join(cwd(), 'server', 'extraction', 'full_vr_29053_extraction.json');
      const vr29053Data = JSON.parse(await readFile(vr29053Path, 'utf-8'));
      
      // Load VR-2261 data (table-by-table extraction)  
      const vr2261Path = join(cwd(), 'server', 'extraction', 'table_by_table_extraction.json');
      let vr2261Data = null;
      try {
        vr2261Data = JSON.parse(await readFile(vr2261Path, 'utf-8'));
      } catch (e) {
        console.log('VR-2261 extraction not available yet');
      }
      
      let totalSections = 0;
      let totalImages = 0;
      const documentsLoaded = [];
      
      // Load VR-2262 document and sections
      if (vr2262Data && vr2262Data.sections) {
        console.log(`Loading VR-2262: ${vr2262Data.sections.length} sections`);
        
        // Create/update VR document
        const vrDoc = await storage.createVRDocument({
          vrNumber: vr2262Data.vr_number || 'VR-2262',
          revision: vr2262Data.revision || 'AE/AF',
          title: vr2262Data.title || 'Hub Issues Visual Reference Standards',
          purpose: vr2262Data.purpose || '',
          scope: vr2262Data.scope || '',
          createdAt: new Date().toISOString(),
          uploadedAt: new Date().toISOString()
        });
        
        // Load sections
        for (const section of vr2262Data.sections) {
          const vrSection = await storage.createVRSection({
            documentId: vrDoc.id,
            sectionId: section.sectionId || `VR2262-${totalSections + 1}`,
            title: section.title || 'Untitled Defect',
            scrapCode: section.scrapCode || null,
            defectCategory: section.defectCategory || null,
            application: section.application || '',
            page: section.page || 1,
            difficultyRank: section.difficultyRank || 1,
            issue: section.issue || '',
            standard: section.standard || '',
            minimumAcceptable: section.minimumAcceptable || '',
            rationale: section.rationale || '',
            images: section.images || [],
            createdAt: new Date().toISOString()
          });
          
          totalSections++;
          totalImages += (section.images || []).length;
        }
        
        documentsLoaded.push(`VR-2262: ${vr2262Data.sections.length} sections`);
      }
      
      // Load VR-29053 document and sections
      if (vr29053Data && vr29053Data.sections) {
        console.log(`Loading VR-29053: ${vr29053Data.sections.length} sections`);
        
        // Create/update VR document
        const vrDoc = await storage.createVRDocument({
          vrNumber: vr29053Data.vr_number || 'VR-29053',
          revision: vr29053Data.revision || 'A/B',
          title: vr29053Data.title || 'Catheter Defect Analysis Standards',
          purpose: vr29053Data.purpose || '',
          scope: vr29053Data.scope || '',
          createdAt: new Date().toISOString(),
          uploadedAt: new Date().toISOString()
        });
        
        // Load sections
        for (const section of vr29053Data.sections) {
          const vrSection = await storage.createVRSection({
            documentId: vrDoc.id,
            sectionId: section.sectionId || `VR29053-${totalSections + 1}`,
            title: section.title || 'Untitled Defect',
            scrapCode: section.scrapCode || null,
            defectCategory: section.defectCategory || null,
            application: section.application || '',
            page: section.page || 1,
            difficultyRank: section.difficultyRank || 1,
            issue: section.issue || '',
            standard: section.standard || '',
            minimumAcceptable: section.minimumAcceptable || '',
            rationale: section.rationale || '',
            images: section.images || [],
            createdAt: new Date().toISOString()
          });
          
          totalSections++;
          totalImages += (section.images || []).length;
        }
        
        documentsLoaded.push(`VR-29053: ${vr29053Data.sections.length} sections`);
      }
      
      // Load VR-2261 data if available
      if (vr2261Data && vr2261Data.sections && Object.keys(vr2261Data.sections).length > 0) {
        console.log(`Loading VR-2261: ${Object.keys(vr2261Data.sections).length} sections`);
        
        // Create/update VR document
        const vrDoc = await storage.createVRDocument({
          vrNumber: 'VR-2261',
          revision: 'CQ',
          title: 'Catheter-Related Operations Visual Reference Standards',
          purpose: 'Visual reference standards for catheter defects',
          scope: 'All catheter manufacturing and inspection processes',
          createdAt: new Date().toISOString(),
          uploadedAt: new Date().toISOString()
        });
        
        // Load sections
        for (const [sectionId, section] of Object.entries(vr2261Data.sections)) {
          const sectionData = section as any;
          const vrSection = await storage.createVRSection({
            documentId: vrDoc.id,
            sectionId: sectionId,
            title: sectionData.title || 'Untitled Defect',
            scrapCode: sectionData.scrap_code || null,
            defectCategory: sectionData.defect_category || null,
            application: sectionData.application || '',
            page: sectionData.page || 1,
            difficultyRank: sectionData.difficulty_rank || 1,
            issue: sectionData.issue || '',
            standard: sectionData.standard || '',
            minimumAcceptable: sectionData.minimum_acceptable || '',
            rationale: sectionData.rationale || '',
            images: sectionData.images || [],
            createdAt: new Date().toISOString()
          });
          
          totalSections++;
          totalImages += (sectionData.images || []).length;
        }
        
        documentsLoaded.push(`VR-2261: ${Object.keys(vr2261Data.sections).length} sections`);
      }
      
      console.log(`Comprehensive VR data loading complete: ${totalSections} sections, ${totalImages} images`);
      
      res.json({
        success: true,
        summary: {
          totalSections,
          totalImages,
          documentsLoaded
        }
      });
      
    } catch (error) {
      console.error('Error loading comprehensive VR data:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to load comprehensive VR data',
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });
}