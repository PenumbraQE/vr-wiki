import fs from 'fs';
import path from 'path';
import { db } from './db';
import { products, vrSections } from '../shared/schema';
import { eq, like, and, or, isNotNull } from "drizzle-orm";

interface ProductRow {
  'Document Number': string;
  'Product Description': string;
  'Product Type': string;
  'Product Sub-Type': string;
  'Hypotube Product (Y/N)': string;
  'Hubbed (Y/N)': string;
  'Hub Type': string;
  'Coated (Y/N)': string;
  'Coating Application': string;
  'Dilator (Y/N)': string;
}

function parseCSVRow(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  
  result.push(current.trim());
  return result;
}

export async function loadProductMasterList() {
  try {
    const csvPath = path.join(process.cwd(), 'attached_assets', 'Product Master List(Full Product List)_1755022799480.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    const lines = csvContent.split('\n').filter(line => line.trim());
    
    // Parse header
    const headers = parseCSVRow(lines[0]);
    console.log('CSV Headers:', headers);
    
    const productsData: any[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values = parseCSVRow(lines[i]);
      if (values.length < headers.length) continue;
      
      const row: any = {};
      headers.forEach((header, index) => {
        row[header] = values[index] || '';
      });
      
      // Map to our schema
      const product = {
        documentNumber: row['Document Number'],
        productDescription: row['Product Description'],
        productType: row['Product Type'],
        productSubType: row['Product Sub-Type'] || null,
        hypotubeProduct: row['Hypotube Product (Y/N)'] === 'Yes',
        hubbed: row['Hubbed (Y/N)'] === 'Yes',
        hubType: row['Hub Type'] || null,
        coated: row['Coated (Y/N)'] === 'Yes',
        coatingApplication: row['Coating Application'] || null,
        dilator: row['Dilator (Y/N)'] === 'Yes',
        createdAt: new Date().toISOString(),
      };
      
      if (product.documentNumber && product.documentNumber.trim() !== '') {
        productsData.push(product);
      }
    }
    
    console.log(`Parsed ${productsData.length} products from CSV`);
    
    // Use in-memory storage instead of database
    const { storage } = await import("./storage");
    
    // Clear existing products and insert new ones
    let insertedCount = 0;
    for (const productData of productsData) {
      try {
        await storage.createProduct(productData);
        insertedCount++;
      } catch (error) {
        console.error(`Error inserting product ${productData.documentNumber}:`, error);
      }
    }
    
    console.log(`Successfully loaded ${insertedCount} products into in-memory storage`);
    return { success: true, count: insertedCount };
    
  } catch (error) {
    console.error('Error loading Product Master List:', error);
    throw error;
  }
}

// Function to create VR-Product associations
export async function createProductAssociations() {
  try {
    // Get all VR sections with applications
    const sections = await db.query.vrSections.findMany({
      where: (vrSections, { isNotNull, ne }) => 
        isNotNull(vrSections.application)
    });
    
    const associations: Array<{ vrSectionId: string; productDocumentNumber: string; matchType: string }> = [];
    
    for (const section of sections) {
      if (!section.application) continue;
      
      // Extract SA-XXXXX-XX patterns from application text
      const saNumbers = section.application.match(/SA-\d+(?:-XX)?/g) || [];
      
      for (const saNumber of saNumbers) {
        // Normalize SA number format 
        const normalizedSA = saNumber.replace('-XX', '').trim();
        const patterns = [
          saNumber, // Original format (SA-12345-XX)
          normalizedSA, // Without -XX (SA-12345)  
          `${normalizedSA}-XX`, // With -XX
          `${normalizedSA}-XXX`, // With -XXX
        ];
        
        for (const pattern of patterns) {
          // Check if product exists
          const matchingProducts = await db.query.products.findMany({
            where: (products, { eq, like }) => 
              eq(products.documentNumber, pattern)
          });
          
          if (matchingProducts.length > 0) {
            for (const product of matchingProducts) {
              associations.push({
                vrSectionId: section.sectionId,
                productDocumentNumber: product.documentNumber,
                matchType: 'direct_sa_match'
              });
            }
          }
        }
      }
      
      // Also match by product characteristics for broader defect applicability
      if (section.application.toLowerCase().includes('all hubbed catheters')) {
        const hubbedProducts = await db.query.products.findMany({
          where: (products, { eq }) => eq(products.hubbed, true)
        });
        
        for (const product of hubbedProducts) {
          associations.push({
            vrSectionId: section.sectionId,
            productDocumentNumber: product.documentNumber,
            matchType: 'hubbed_catheter_match'
          });
        }
      }
      
      if (section.application.toLowerCase().includes('hypotube')) {
        const hypotubeProducts = await db.query.products.findMany({
          where: (products, { eq }) => eq(products.hypotubeProduct, true)
        });
        
        for (const product of hypotubeProducts) {
          associations.push({
            vrSectionId: section.sectionId,
            productDocumentNumber: product.documentNumber,
            matchType: 'hypotube_match'
          });
        }
      }
    }
    
    console.log(`Created ${associations.length} VR-Product associations`);
    
    // For now, we'll store these associations in memory or return them
    // In a full implementation, we'd have a proper association table
    return associations;
    
  } catch (error) {
    console.error('Error creating product associations:', error);
    throw error;
  }
}