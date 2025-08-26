/**
 * Focused VR Parser for VR-2262 and VR-29053
 * These documents have consistent structure making them ideal for robust parsing
 */

import { promises as fs } from 'fs';
import path from 'path';

export interface VRSection {
  id: string;
  vrNumber: string;
  sectionNumber: number;
  defectCode: string;
  title: string;
  category: string;
  page: number;
  application: string;
  parsedProducts: ProductMatch[];
  description: string;
  acceptanceCriteria: string;
  images: VRImage[];
}

export interface ProductMatch {
  matchType: 'specific_sa' | 'all_category' | 'characteristic' | 'exclusion';
  value: string;
  confidence: number;
}

export interface VRImage {
  src: string;
  type: 'ACCEPT' | 'REJECT';
  label: string;
}

export class VR2262_29053Parser {
  
  /**
   * Parse application text for VR-2262 and VR-29053
   * These documents have cleaner, more consistent application text
   */
  static parseApplication(applicationText: string): ProductMatch[] {
    const matches: ProductMatch[] = [];
    const text = applicationText.trim();
    
    // VR-2262 Pattern: "All Hubbed Catheters"
    if (text === 'All Hubbed Catheters') {
      matches.push({
        matchType: 'characteristic',
        value: 'hubbed',
        confidence: 100
      });
      matches.push({
        matchType: 'all_category',
        value: 'catheter',
        confidence: 100
      });
      return matches;
    }
    
    // VR-29053 Pattern: "All Penumbra catheters with glue on hubs"
    if (text === 'All Penumbra catheters with glue on hubs') {
      matches.push({
        matchType: 'specific_sa',
        value: 'penumbra',
        confidence: 95
      });
      matches.push({
        matchType: 'characteristic',
        value: 'glue_hub',
        confidence: 100
      });
      matches.push({
        matchType: 'all_category',
        value: 'catheter',
        confidence: 100
      });
      return matches;
    }
    
    // Pattern: "All Catheters with a Hypotube"
    if (text === 'All Catheters with a Hypotube') {
      matches.push({
        matchType: 'characteristic',
        value: 'hypotube',
        confidence: 100
      });
      matches.push({
        matchType: 'all_category',
        value: 'catheter',
        confidence: 100
      });
      return matches;
    }
    
    // Pattern: "Dilator with Molded Hub"
    if (text === 'Dilator with Molded Hub') {
      matches.push({
        matchType: 'characteristic',
        value: 'dilator',
        confidence: 100
      });
      matches.push({
        matchType: 'characteristic',
        value: 'molded_hub',
        confidence: 95
      });
      return matches;
    }
    
    // Pattern: "All Catheters with an Insert-Molded Hub"
    if (text === 'All Catheters with an Insert-Molded Hub') {
      matches.push({
        matchType: 'characteristic',
        value: 'insert_molded_hub',
        confidence: 95
      });
      matches.push({
        matchType: 'all_category',
        value: 'catheter',
        confidence: 100
      });
      return matches;
    }
    
    // Pattern with specific SA numbers
    const saPattern = /SA-(\d+)(-XX)?/gi;
    const saMatches = [...text.matchAll(saPattern)];
    if (saMatches.length > 0) {
      for (const match of saMatches) {
        matches.push({
          matchType: 'specific_sa',
          value: `SA-${match[1]}`,
          confidence: 100
        });
      }
      
      // Also check if it mentions catheter types
      if (text.includes('Catheter')) {
        matches.push({
          matchType: 'all_category',
          value: 'catheter',
          confidence: 90
        });
      }
    }
    
    return matches;
  }
  
  /**
   * Determine defect category based on title and code
   */
  static getDefectCategory(title: string, defectCode: string): string {
    const titleLower = title.toLowerCase();
    const code = parseInt(defectCode) || 0;
    
    // VR-2262 categories (Hub Issues)
    if (titleLower.includes('hub') || titleLower.includes('luer')) {
      return 'HUB_DEFECTS';
    }
    if (titleLower.includes('sink mark') || titleLower.includes('scratch')) {
      return 'HUB_SURFACE';
    }
    if (titleLower.includes('taper')) {
      return 'HUB_GEOMETRY';
    }
    if (titleLower.includes('crack') || titleLower.includes('crazing')) {
      return 'HUB_STRUCTURAL';
    }
    if (titleLower.includes('delamination')) {
      return 'DELAMINATION';
    }
    if (titleLower.includes('void') || titleLower.includes('bubble')) {
      return 'HUB_VOIDS';
    }
    if (titleLower.includes('particulate')) {
      return 'CONTAMINATION';
    }
    if (titleLower.includes('flash')) {
      return 'HUB_MOLDING';
    }
    
    // VR-29053 categories (Glue-on Hub Issues)
    if (code >= 540 && code < 560) {
      return 'GLUE_HUB_DEFECTS';
    }
    
    // Default based on code ranges
    if (code >= 540 && code < 550) return 'HUB_STRUCTURAL';
    if (code >= 550 && code < 560) return 'HUB_ASSEMBLY';
    
    return 'HUB_GENERAL';
  }
  
  /**
   * Load VR-2262 sections
   */
  static async loadVR2262(): Promise<VRSection[]> {
    const sections: VRSection[] = [];
    
    try {
      const filePath = path.join(process.cwd(), 'server', 'extraction', 'vr_2262_extraction.json');
      const data = JSON.parse(await fs.readFile(filePath, 'utf-8'));
      
      if (data.sections && Array.isArray(data.sections)) {
        for (let i = 0; i < data.sections.length; i++) {
          const section = data.sections[i];
          
          const vrSection: VRSection = {
            id: section.sectionId || `vr2262-section-${i + 1}`,
            vrNumber: 'VR-2262',
            sectionNumber: i + 1,
            defectCode: section.defectCode || '',
            title: section.title || '',
            category: this.getDefectCategory(section.title || '', section.defectCode || ''),
            page: section.page || 0,
            application: section.application || '',
            parsedProducts: this.parseApplication(section.application || ''),
            description: section.description || '',
            acceptanceCriteria: section.acceptance_criteria || '',
            images: []
          };
          
          // Process images
          if (section.images && Array.isArray(section.images)) {
            for (const img of section.images) {
              vrSection.images.push({
                src: img.src,
                type: img.type === 'ACCEPT' ? 'ACCEPT' : 'REJECT',
                label: img.label || img.alt || ''
              });
            }
          }
          
          sections.push(vrSection);
        }
      }
      
      console.log(`✅ Loaded ${sections.length} sections from VR-2262`);
    } catch (error) {
      console.error('Error loading VR-2262:', error);
    }
    
    return sections;
  }
  
  /**
   * Load VR-29053 sections
   */
  static async loadVR29053(): Promise<VRSection[]> {
    const sections: VRSection[] = [];
    
    try {
      const filePath = path.join(process.cwd(), 'server', 'extraction', 'vr_29053_extraction.json');
      const data = JSON.parse(await fs.readFile(filePath, 'utf-8'));
      
      if (data.sections && Array.isArray(data.sections)) {
        for (let i = 0; i < data.sections.length; i++) {
          const section = data.sections[i];
          
          const vrSection: VRSection = {
            id: section.sectionId || `vr29053-section-${i + 1}`,
            vrNumber: 'VR-29053',
            sectionNumber: i + 1,
            defectCode: section.defectCode || '',
            title: section.title || '',
            category: this.getDefectCategory(section.title || '', section.defectCode || ''),
            page: section.page || 0,
            application: section.application || '',
            parsedProducts: this.parseApplication(section.application || ''),
            description: section.description || '',
            acceptanceCriteria: section.acceptance_criteria || '',
            images: []
          };
          
          // Process images
          if (section.images && Array.isArray(section.images)) {
            for (const img of section.images) {
              vrSection.images.push({
                src: img.src,
                type: img.type === 'ACCEPT' ? 'ACCEPT' : 'REJECT',
                label: img.label || img.alt || ''
              });
            }
          }
          
          sections.push(vrSection);
        }
      }
      
      console.log(`✅ Loaded ${sections.length} sections from VR-29053`);
    } catch (error) {
      console.error('Error loading VR-29053:', error);
    }
    
    return sections;
  }
  
  /**
   * Load all sections from both documents
   */
  static async loadAllSections(): Promise<VRSection[]> {
    const [vr2262, vr29053] = await Promise.all([
      this.loadVR2262(),
      this.loadVR29053()
    ]);
    
    return [...vr2262, ...vr29053];
  }
}