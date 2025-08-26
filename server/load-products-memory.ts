import fs from 'fs';
import path from 'path';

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

export async function loadProductsIntoMemory() {
  try {
    const csvPath = path.join(process.cwd(), 'attached_assets', 'Product Master List(Full Product List)_1755022799480.csv');
    const csvContent = fs.readFileSync(csvPath, 'utf-8');
    
    const lines = csvContent.split('\n').filter(line => line.trim() !== '');
    const headers = parseCSVRow(lines[0]);
    
    console.log('CSV Headers:', headers);
    
    const productsData = [];
    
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
    
    // Use in-memory storage
    const { storage } = await import("./storage");
    
    // Load products into memory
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