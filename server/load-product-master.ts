import { readFileSync } from "fs";
import { db } from "./db";
import { productMaster } from "../shared/schema";
import { eq } from "drizzle-orm";

interface ProductMasterRow {
  'Document Number': string;
  'Product Description': string;
  'Product Type': string;
  'Product Sub-Type': string;
  'Hypotube Product (Y/N)': string;
  'Hubbed (Y/N)': string;
  'Hub Type': string;
  'Coated (Y/N)': string;
  'Coating Application': string;
  ' Dilator (Y/N)': string; // Note: space at beginning
}

/**
 * Parse CSV content into structured data
 */
function parseCSV(content: string): ProductMasterRow[] {
  const lines = content.split('\n');
  const headers = lines[0].split(',').map(h => h.trim());
  const rows: ProductMasterRow[] = [];
  
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Parse CSV with proper quote handling
    const values = parseCSVLine(line);
    if (values.length < headers.length) continue;
    
    const row: any = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j]?.trim() || '';
    }
    rows.push(row as ProductMasterRow);
  }
  
  return rows;
}

/**
 * Parse a single CSV line with quote handling
 */
function parseCSVLine(line: string): string[] {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // Escaped quote
        current += '"';
        i++; // Skip next quote
      } else {
        // Toggle quote state
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // End of field
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  
  // Add the last field
  result.push(current);
  return result;
}

/**
 * Convert Y/N string to boolean
 */
function parseYesNo(value: string): boolean {
  return value?.toUpperCase() === 'Y' || value?.toUpperCase() === 'YES';
}

/**
 * Load product master data from CSV
 */
export async function loadProductMaster(csvPath: string) {
  try {
    console.log(`Loading product master data from ${csvPath}...`);
    
    // Read and parse CSV
    const csvContent = readFileSync(csvPath, 'utf-8');
    const rows = parseCSV(csvContent);
    
    console.log(`Parsed ${rows.length} product records`);
    
    // Clear existing data
    await db.delete(productMaster);
    console.log('Cleared existing product master data');
    
    // Process and insert each row
    let inserted = 0;
    let errors = 0;
    
    for (const row of rows) {
      try {
        if (!row['Document Number']) {
          continue; // Skip empty document numbers
        }
        
        const productData = {
          documentNumber: row['Document Number'],
          productDescription: row['Product Description'] || '',
          productType: row['Product Type'] || '',
          productSubType: row['Product Sub-Type'] || '',
          hypotubeProduct: parseYesNo(row['Hypotube Product (Y/N)']) ? 1 : 0,
          hubbed: parseYesNo(row['Hubbed (Y/N)']) ? 1 : 0,
          hubType: row['Hub Type'] || null,
          coated: parseYesNo(row['Coated (Y/N)']) ? 1 : 0,
          coatingApplication: row['Coating Application'] || null,
          dilator: parseYesNo(row[' Dilator (Y/N)']) ? 1 : 0, // Note space at beginning
          createdAt: new Date().toISOString()
        };
        
        await db.insert(productMaster).values(productData);
        inserted++;
        
      } catch (error) {
        console.error(`Error inserting product ${row['Document Number']}:`, error);
        errors++;
      }
    }
    
    console.log(`Product master loading completed:`);
    console.log(`  - ${inserted} products inserted`);
    console.log(`  - ${errors} errors`);
    
    return { success: true, inserted, errors };
    
  } catch (error) {
    console.error('Error loading product master:', error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

// If run directly, load the product master
if (import.meta.url === `file://${process.argv[1]}`) {
  loadProductMaster('attached_assets/Product Master List(Full Product List)_1755022799480.csv')
    .then((result) => {
      if (result.success) {
        console.log('Product master loading completed successfully');
        process.exit(0);
      } else {
        console.error('Product master loading failed:', result.error);
        process.exit(1);
      }
    })
    .catch((error) => {
      console.error('Unexpected error:', error);
      process.exit(1);
    });
}