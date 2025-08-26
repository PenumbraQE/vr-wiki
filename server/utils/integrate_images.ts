#!/usr/bin/env node
/**
 * Integration script to load authentic VR-2261 images into VRWiki
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

interface ExtractedImageData {
  success: boolean;
  total_images: number;
  images_by_section: Record<string, Array<{
    src: string;
    alt: string;
    label: string;
    filename: string;
  }>>;
}

export function loadVR2261Images(): ExtractedImageData | null {
  try {
    const imagesPath = join(__dirname, 'extracted_images.json');
    
    if (!existsSync(imagesPath)) {
      console.log('No extracted images file found');
      return null;
    }
    
    const imageData: ExtractedImageData = JSON.parse(readFileSync(imagesPath, 'utf8'));
    
    if (imageData.success && imageData.total_images > 0) {
      console.log(`Found ${imageData.total_images} authentic images from VR-2261`);
      
      // Log sections with images
      const sectionsWithImages = Object.entries(imageData.images_by_section)
        .filter(([_, images]) => images.length > 0)
        .map(([section, images]) => `${section}: ${images.length} images`);
      
      console.log('Sections with images:', sectionsWithImages);
      
      return imageData;
    }
    
    return null;
  } catch (error) {
    console.error('Error loading VR-2261 images:', error);
    return null;
  }
}

export function mapImagesToDefectSections(imageData: ExtractedImageData): Record<string, any[]> {
  const mappedImages: Record<string, any[]> = {};
  
  // Map known defect patterns to section IDs
  const defectMapping = {
    'rough-transition': ['226-4', 'transition'],
    'exposed-coil': ['226-4', 'coil', 'exposed'],
    'coating-flaking': ['226-4', 'coating', 'flaking'],
    'particulate-contamination': ['226-4', 'particulate'],
    'volcano': ['226-4', 'volcano'],
    'bubble-large': ['226-4', 'bubble'],
    'discoloration': ['226-4', 'discoloration'],
    'stretch-marks': ['226-4', 'stretch'],
    'scratch': ['226-4', 'scratch'],
    'kink': ['226-4', 'kink']
  };
  
  // Primary source of images is section 226-4 (main defect catalog)
  const mainImages = imageData.images_by_section['226-4'] || [];
  
  if (mainImages.length > 0) {
    // Distribute images across defect sections
    // Take first 6 images for key defects
    const imagesPerSection = Math.min(6, Math.floor(mainImages.length / Object.keys(defectMapping).length));
    
    let imageIndex = 0;
    Object.entries(defectMapping).forEach(([sectionId, keywords]) => {
      const sectionImages = mainImages.slice(imageIndex, imageIndex + imagesPerSection);
      
      if (sectionImages.length > 0) {
        mappedImages[sectionId] = sectionImages.map((img, idx) => ({
          src: img.src,
          alt: `${sectionId} example ${idx + 1}`,
          label: idx === 0 ? 'ACCEPT' : idx === 1 ? 'BORDERLINE' : 'REJECT'
        }));
      }
      
      imageIndex += imagesPerSection;
    });
  }
  
  // Also check for other sections with images
  Object.entries(imageData.images_by_section).forEach(([sectionKey, images]) => {
    if (sectionKey !== '226-4' && images.length > 0) {
      // Map to section ID if possible
      const cleanSectionId = sectionKey.toLowerCase().replace(/[^a-z0-9-]/g, '-');
      if (!mappedImages[cleanSectionId]) {
        mappedImages[cleanSectionId] = images.slice(0, 3).map((img, idx) => ({
          src: img.src,
          alt: img.alt,
          label: img.label || 'EXAMPLE'
        }));
      }
    }
  });
  
  return mappedImages;
}

// For testing
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

if (import.meta.url === `file://${process.argv[1]}`) {
  const imageData = loadVR2261Images();
  if (imageData) {
    const mapped = mapImagesToDefectSections(imageData);
    console.log('Mapped images to sections:', Object.keys(mapped));
  }
}