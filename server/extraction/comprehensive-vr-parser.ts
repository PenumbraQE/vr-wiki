/**
 * Comprehensive VR Document Parser
 * 
 * This module provides intelligent parsing of VR documents to extract:
 * - Defect codes and categories from table of contents
 * - Applications text with proper segmentation
 * - Product associations based on semantic understanding
 * - Accept/reject criteria and images
 */

import { promises as fs } from 'fs';
import path from 'path';

// Define the structure of parsed VR data
export interface ParsedVRSection {
  sectionId: string;
  defectCode?: string;
  scrapCode?: string;
  pageNumber: number;
  title: string;
  defectCategory: string;
  rawApplication: string;
  parsedApplications: ParsedApplication[];
  issue: string;
  standard: string;
  minimumAcceptable?: string;
  rationale: string;
  acceptImages: ImageData[];
  rejectImages: ImageData[];
  referenceImages?: ImageData[];
  extractionConfidence: number;
}

export interface ParsedApplication {
  type: 'specific_product' | 'product_category' | 'characteristic_match' | 'exclusion';
  value: string;
  normalized: string;
  confidence: number;
}

export interface ImageData {
  src: string;
  alt: string;
  label: string;
  criteria?: string;
}

export class ComprehensiveVRParser {
  /**
   * Parse application text to extract structured product associations
   */
  static parseApplicationText(rawText: string): ParsedApplication[] {
    const applications: ParsedApplication[] = [];
    const text = rawText.trim();
    
    // Clean up malformed text from VR-2261 extraction
    let cleanText = text;
    if (text.includes('Application:')) {
      const parts = text.split('Application:');
      if (parts.length > 1) {
        cleanText = parts[1].split('Scrap')[0].trim();
      }
    }
    
    // Pattern 1: "All [Category] Catheters" (e.g., "All Hubbed Catheters")
    const allCategoryPattern = /All\s+(\w+)\s+Catheters/gi;
    const categoryMatches = cleanText.matchAll(allCategoryPattern);
    for (const match of categoryMatches) {
      const characteristic = match[1].toLowerCase();
      applications.push({
        type: 'characteristic_match',
        value: `${characteristic} catheters`,
        normalized: characteristic,
        confidence: 95
      });
    }
    
    // Pattern 2: Specific SA numbers (e.g., "SA-1234-XX", "SA-5678")
    const saPattern = /SA-(\d+)(-XX)?/gi;
    const saMatches = cleanText.matchAll(saPattern);
    for (const match of saMatches) {
      const saNumber = `SA-${match[1]}`;
      applications.push({
        type: 'specific_product',
        value: match[0],
        normalized: saNumber,
        confidence: 100
      });
    }
    
    // Pattern 3: "All Catheters" (general)
    if (/All\s+Catheters(?!\s+with|\s+except)/i.test(cleanText)) {
      applications.push({
        type: 'product_category',
        value: 'All Catheters',
        normalized: 'catheter',
        confidence: 90
      });
    }
    
    // Pattern 4: "All Catheters with [Feature]"
    const withFeaturePattern = /All\s+Catheters\s+with\s+(?:a\s+|an\s+)?(.+?)(?:\s*$|\s*\()/gi;
    const withMatches = cleanText.matchAll(withFeaturePattern);
    for (const match of withMatches) {
      const feature = match[1].trim().toLowerCase();
      
      // Map features to product characteristics
      if (feature.includes('hypotube')) {
        applications.push({
          type: 'characteristic_match',
          value: 'hypotube',
          normalized: 'hypotube',
          confidence: 95
        });
      } else if (feature.includes('grilamid')) {
        applications.push({
          type: 'characteristic_match',
          value: 'grilamid',
          normalized: 'grilamid',
          confidence: 90
        });
      } else if (feature.includes('tie layer')) {
        applications.push({
          type: 'characteristic_match',
          value: 'tie layer',
          normalized: 'tie_layer',
          confidence: 85
        });
      } else if (feature.includes('id band')) {
        applications.push({
          type: 'characteristic_match',
          value: 'id band',
          normalized: 'id_band',
          confidence: 85
        });
      } else if (feature.includes('midjoint')) {
        applications.push({
          type: 'characteristic_match',
          value: 'midjoint',
          normalized: 'midjoint',
          confidence: 90
        });
      }
    }
    
    // Pattern 5: Exclusions (e.g., "EXCEPT SA-8927")
    const exceptPattern = /EXCEPT\s+(.+?)(?:\s*$|\s*\))/gi;
    const exceptMatches = cleanText.matchAll(exceptPattern);
    for (const match of exceptMatches) {
      const excluded = match[1].trim();
      // Extract SA numbers from exclusion
      const excludedSAs = excluded.match(/SA-\d+/gi) || [];
      for (const sa of excludedSAs) {
        applications.push({
          type: 'exclusion',
          value: sa,
          normalized: sa.toUpperCase(),
          confidence: 100
        });
      }
    }
    
    // Pattern 6: Specific product names
    const productNames = [
      'Neuron MAX',
      'Penumbra',
      'Reperfusion Catheter',
      'Select Catheter',
      'Advanced PX',
      'Platinum PX',
      'Aspiration Catheter',
      'Dilator'
    ];
    
    for (const productName of productNames) {
      const regex = new RegExp(productName, 'gi');
      if (regex.test(cleanText)) {
        applications.push({
          type: 'specific_product',
          value: productName,
          normalized: productName.toLowerCase().replace(/\s+/g, '_'),
          confidence: 85
        });
      }
    }
    
    // Pattern 7: Coating-related patterns
    if (/coated|coating|hydrophilic/i.test(cleanText)) {
      applications.push({
        type: 'characteristic_match',
        value: 'coated',
        normalized: 'coated',
        confidence: 90
      });
    }
    
    // Pattern 8: Hub-related patterns
    if (/hub|hubbed|glue.*hub|molded.*hub/i.test(cleanText)) {
      applications.push({
        type: 'characteristic_match',
        value: 'hubbed',
        normalized: 'hubbed',
        confidence: 90
      });
    }
    
    // Pattern 9: "All Laminated Products"
    if (/All\s+Laminated\s+Products/i.test(cleanText)) {
      applications.push({
        type: 'product_category',
        value: 'laminated products',
        normalized: 'laminated',
        confidence: 85
      });
    }
    
    return applications;
  }
  
  /**
   * Extract defect category from title and context
   */
  static extractDefectCategory(title: string, scrapCode?: string): string {
    const titleLower = title.toLowerCase();
    
    // Coating-related defects
    if (/coating|flaking|flowering|uneven/i.test(titleLower)) {
      return 'COATING';
    }
    
    // Structural defects
    if (/crack|break|kink|bend|rough|separated|exposed|divot|serpent/i.test(titleLower)) {
      return 'STRUCTURAL';
    }
    
    // Hub-related defects
    if (/hub|sink mark|scratch.*hub|wire.*hub|bubble.*hub|flash|luer/i.test(titleLower)) {
      return 'HUB';
    }
    
    // Contamination defects
    if (/particulate|contamination|foreign|ink/i.test(titleLower)) {
      return 'CONTAMINATION';
    }
    
    // Assembly defects
    if (/delamination|transition|junction|assembly|midjoint/i.test(titleLower)) {
      return 'ASSEMBLY';
    }
    
    // Dimensional defects
    if (/ovality|dimension|length|diameter|circumferential/i.test(titleLower)) {
      return 'DIMENSIONAL';
    }
    
    // Visual defects
    if (/discoloration|visual|appearance|inverse|volcano/i.test(titleLower)) {
      return 'VISUAL';
    }
    
    // Default category based on scrap code ranges
    if (scrapCode) {
      const code = parseInt(scrapCode);
      if (!isNaN(code)) {
        if (code >= 500 && code < 520) return 'COATING';
        if (code >= 520 && code < 540) return 'STRUCTURAL';
        if (code >= 540 && code < 560) return 'HUB';
        if (code >= 560 && code < 580) return 'ASSEMBLY';
        if (code >= 580 && code < 600) return 'CONTAMINATION';
        if (code >= 600 && code < 620) return 'DIMENSIONAL';
        if (code >= 620 && code < 640) return 'VISUAL';
      }
    }
    
    return 'GENERAL';
  }
  
  /**
   * Calculate extraction confidence based on data completeness
   */
  static calculateConfidence(section: Partial<ParsedVRSection>): number {
    let confidence = 100;
    
    // Reduce confidence for missing critical fields
    if (!section.rawApplication || section.rawApplication.length < 10) confidence -= 20;
    if (!section.issue || section.issue.length < 10) confidence -= 15;
    if (!section.standard || section.standard.length < 10) confidence -= 15;
    if (!section.scrapCode) confidence -= 10;
    if (!section.acceptImages || section.acceptImages.length === 0) confidence -= 10;
    if (!section.parsedApplications || section.parsedApplications.length === 0) confidence -= 20;
    
    return Math.max(confidence, 0);
  }
  
  /**
   * Load and parse VR extraction data
   */
  static async loadVRExtractions(): Promise<Map<string, ParsedVRSection[]>> {
    const sectionsMap = new Map<string, ParsedVRSection[]>();
    
    // Load VR-2261 (table-by-table extraction)
    try {
      const vr2261Path = path.join(process.cwd(), 'server', 'extraction', 'table_by_table_extraction.json');
      const vr2261Data = JSON.parse(await fs.readFile(vr2261Path, 'utf-8'));
      const vr2261Sections: ParsedVRSection[] = [];
      
      if (vr2261Data.sections) {
        for (const [sectionId, section] of Object.entries(vr2261Data.sections as any)) {
          const defectInfo = section.defect_info || {};
          const rawApplication = defectInfo.application || '';
          
          const parsedSection: ParsedVRSection = {
            sectionId: `VR2261-${sectionId}`,
            defectCode: section.scrap_code,
            scrapCode: section.scrap_code,
            pageNumber: parseInt(section.page_reference) || 0,
            title: section.title || 'Unknown Defect',
            defectCategory: this.extractDefectCategory(section.title, section.scrap_code),
            rawApplication,
            parsedApplications: this.parseApplicationText(rawApplication),
            issue: defectInfo.issue || '',
            standard: defectInfo.standard || '',
            minimumAcceptable: defectInfo.minimum_acceptable,
            rationale: defectInfo.rationale || '',
            acceptImages: [],
            rejectImages: [],
            extractionConfidence: 0
          };
          
          // Process images
          if (section.images && Array.isArray(section.images)) {
            for (const img of section.images) {
              const imageData: ImageData = {
                src: img.src,
                alt: img.alt || '',
                label: img.label || '',
                criteria: ''
              };
              
              // Categorize images based on label or context
              if (img.label && img.label.toLowerCase().includes('accept')) {
                parsedSection.acceptImages.push(imageData);
              } else if (img.label && img.label.toLowerCase().includes('reject')) {
                parsedSection.rejectImages.push(imageData);
              } else {
                // Default to reject for VR-2261 as most are reject examples
                parsedSection.rejectImages.push(imageData);
              }
            }
          }
          
          parsedSection.extractionConfidence = this.calculateConfidence(parsedSection);
          vr2261Sections.push(parsedSection);
        }
      }
      
      sectionsMap.set('VR-2261', vr2261Sections);
      console.log(`Loaded ${vr2261Sections.length} sections from VR-2261`);
    } catch (error) {
      console.error('Error loading VR-2261:', error);
    }
    
    // Load VR-2262
    try {
      const vr2262Path = path.join(process.cwd(), 'server', 'extraction', 'vr_2262_extraction.json');
      const vr2262Data = JSON.parse(await fs.readFile(vr2262Path, 'utf-8'));
      const vr2262Sections: ParsedVRSection[] = [];
      
      if (vr2262Data.sections) {
        for (const section of vr2262Data.sections) {
          const parsedSection: ParsedVRSection = {
            sectionId: section.sectionId || `VR2262-${vr2262Sections.length + 1}`,
            defectCode: section.defectCode,
            scrapCode: section.defectCode,
            pageNumber: section.page || 0,
            title: section.title || 'Unknown Defect',
            defectCategory: this.extractDefectCategory(section.title, section.defectCode),
            rawApplication: section.application || '',
            parsedApplications: this.parseApplicationText(section.application || ''),
            issue: section.description || '',
            standard: section.acceptance_criteria || '',
            minimumAcceptable: '',
            rationale: '',
            acceptImages: [],
            rejectImages: [],
            extractionConfidence: 0
          };
          
          // Process images
          if (section.images && Array.isArray(section.images)) {
            for (const img of section.images) {
              const imageData: ImageData = {
                src: img.src,
                alt: img.alt || '',
                label: img.label || img.type || '',
                criteria: ''
              };
              
              if (img.type === 'ACCEPT' || (img.label && img.label.includes('ACCEPT'))) {
                parsedSection.acceptImages.push(imageData);
              } else if (img.type === 'REJECT' || (img.label && img.label.includes('REJECT'))) {
                parsedSection.rejectImages.push(imageData);
              } else {
                parsedSection.rejectImages.push(imageData);
              }
            }
          }
          
          parsedSection.extractionConfidence = this.calculateConfidence(parsedSection);
          vr2262Sections.push(parsedSection);
        }
      }
      
      sectionsMap.set('VR-2262', vr2262Sections);
      console.log(`Loaded ${vr2262Sections.length} sections from VR-2262`);
    } catch (error) {
      console.error('Error loading VR-2262:', error);
    }
    
    // Load VR-29053
    try {
      const vr29053Path = path.join(process.cwd(), 'server', 'extraction', 'vr_29053_extraction.json');
      const vr29053Data = JSON.parse(await fs.readFile(vr29053Path, 'utf-8'));
      const vr29053Sections: ParsedVRSection[] = [];
      
      if (vr29053Data.sections) {
        for (const section of vr29053Data.sections) {
          const parsedSection: ParsedVRSection = {
            sectionId: section.sectionId || `VR29053-${vr29053Sections.length + 1}`,
            defectCode: section.defectCode,
            scrapCode: section.defectCode,
            pageNumber: section.page || 0,
            title: section.title || 'Unknown Defect',
            defectCategory: this.extractDefectCategory(section.title, section.defectCode),
            rawApplication: section.application || '',
            parsedApplications: this.parseApplicationText(section.application || ''),
            issue: section.description || '',
            standard: section.acceptance_criteria || '',
            minimumAcceptable: '',
            rationale: '',
            acceptImages: [],
            rejectImages: [],
            extractionConfidence: 0
          };
          
          // Process images
          if (section.images && Array.isArray(section.images)) {
            for (const img of section.images) {
              const imageData: ImageData = {
                src: img.src,
                alt: img.alt || '',
                label: img.label || img.type || '',
                criteria: ''
              };
              
              if (img.type === 'ACCEPT' || (img.label && img.label.includes('ACCEPT'))) {
                parsedSection.acceptImages.push(imageData);
              } else if (img.type === 'REJECT' || (img.label && img.label.includes('REJECT'))) {
                parsedSection.rejectImages.push(imageData);
              } else {
                parsedSection.rejectImages.push(imageData);
              }
            }
          }
          
          parsedSection.extractionConfidence = this.calculateConfidence(parsedSection);
          vr29053Sections.push(parsedSection);
        }
      }
      
      sectionsMap.set('VR-29053', vr29053Sections);
      console.log(`Loaded ${vr29053Sections.length} sections from VR-29053`);
    } catch (error) {
      console.error('Error loading VR-29053:', error);
    }
    
    return sectionsMap;
  }
}