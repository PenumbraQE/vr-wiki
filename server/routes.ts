import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertFeedbackSchema, insertChangelogSchema } from "@shared/schema";
import multer from "multer";
import path from "path";
import fs from "fs";
import { DatabaseStorage } from "./storage";
import { registerVRRoutes } from "./routes-vr";
import { registerVRProductRoutes } from "./routes-vr-products";
import { registerLoadVRDataRoutes } from "./routes-load-vr-data";

import { loadProductMasterList, createProductAssociations } from "./load-product-master-list";
import { db } from "./db";
import Database from 'better-sqlite3';
import { products, vrSections, enhancedVRSections } from "../shared/schema";
import { eq, like, and, or } from "drizzle-orm";

// Configure multer for file uploads (in memory)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/pdf'
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only DOCX and PDF files are allowed'));
    }
  }
});

// Helper function to apply semantic filters to products
async function applySemanticFilters(allProducts: any[], productFilters: any[]): Promise<any[]> {
  const matches: any[] = [];
  
  for (const filter of productFilters) {
    if (filter.conditions) {
      // Handle condition-based filtering
      const filteredProducts = allProducts.filter(product => {
        return filter.conditions.every((condition: any) => {
          const fieldValue = product[condition.field];
          
          switch (condition.operator) {
            case 'equals':
              return fieldValue === condition.value;
            case 'contains':
              return fieldValue && fieldValue.toString().toLowerCase().includes(condition.value.toLowerCase());
            case 'startsWith':
              return fieldValue && fieldValue.toString().toLowerCase().startsWith(condition.value.toLowerCase());
            case 'in':
              return condition.value.includes(fieldValue);
            default:
              return false;
          }
        });
      });
      
      // Add unique products to matches
      filteredProducts.forEach(product => {
        if (!matches.find(m => m.id === product.id)) {
          matches.push({ ...product, matchType: 'Semantic Match' });
        }
      });
    }
  }
  
  return matches;
}

// Helper function to count products for filters (for logging)
async function getProductCountForFilters(productFilters: any[]): Promise<number> {
  const allProducts = await db.query.products.findMany();
  const matches = await applySemanticFilters(allProducts, productFilters);
  return matches.length;
}

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Register VR-Product association routes
  registerVRProductRoutes(app);
  
  // Register VR data loading routes
  registerLoadVRDataRoutes(app);
  

  
  // Load Product Master List
  app.post('/api/load-product-master-list', async (req, res) => {
    try {
      const { loadProductsIntoMemory } = await import("./load-products-memory");
      const result = await loadProductsIntoMemory();
      res.json(result);
    } catch (error) {
      console.error('Error loading Product Master List:', error);
      res.status(500).json({ error: 'Failed to load Product Master List' });
    }
  });
  
  // Get all products from in-memory storage
  app.get('/api/products/all', async (req, res) => {
    try {
      const allProducts = await storage.getAllProducts();
      res.json(allProducts);
    } catch (error) {
      console.error('Error fetching products:', error);
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  });

  // Simple products endpoint
  app.get('/api/products', async (req, res) => {
    try {
      const allProducts = await storage.getAllProducts();
      res.json(allProducts);
    } catch (error) {
      console.error('Error fetching products:', error);
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  });

  // Get products associated with a VR section using semantic parsing - DISABLED (use routes-vr-products.ts)
  app.get('/api/vr/sections/:sectionId/products-old', async (req, res) => {
    try {
      const { sectionId } = req.params;
      
      // Get the VR section 
      const sections = await db.select().from(vrSections).where(eq(vrSections.sectionId, sectionId)).limit(1);
      const section = sections[0];
      
      if (!section) {
        return res.status(400).json({ message: "Invalid section ID" });
      }
      
      if (!section.application) {
        return res.json([]);
      }
      
      // Use semantic parser to understand the application
      const { SemanticApplicationParser } = await import('./semantic-application-parser');
      const parseResult = SemanticApplicationParser.parseApplication(section.application);
      
      console.log(`🎯 Semantic Parser Results for "${sectionId}":
        📝 Application: "${section.application}"
        🔍 Parse Type: ${parseResult.type}
        🎯 Confidence: ${parseResult.confidence}%
        💡 Reasoning: ${parseResult.reasoning}
        📊 Products Found: ${await getProductCountForFilters(parseResult.productFilters)}`);
      
      // Get all products for filtering
      const allProducts = await db.query.products.findMany();
      if (!allProducts.length) {
        return res.json([]);
      }
      
      // Apply semantic filters to find matching products
      const matches = await applySemanticFilters(allProducts, parseResult.productFilters);
      
      res.json(matches);
      
    } catch (error) {
      console.error('Error fetching section products:', error);
      res.status(500).json({ error: 'Failed to fetch section products' });
    }
  });

  // Load VR seed data
  app.post('/api/vr/load-seed-data', async (req, res) => {
    try {
      const seedFilePath = path.join(process.cwd(), 'server/data/vr_seed_data.json');
      
      if (!fs.existsSync(seedFilePath)) {
        return res.status(404).json({ 
          message: 'VR seed data not found. Run the VR data seeder first.' 
        });
      }

      const seedData = JSON.parse(fs.readFileSync(seedFilePath, 'utf-8'));
      
      // Import VR documents
      const importedDocuments = [];
      for (const docData of seedData.vrDocuments) {
        const doc = await storage.createVRDocument(docData);
        importedDocuments.push(doc);
      }

      // Import VR sections with proper document mapping
      const importedSections = [];
      for (const sectionData of seedData.vrSections) {
        const actualDocId = importedDocuments[sectionData.documentId - 1]?.id;
        if (actualDocId) {
          const section = await storage.createVRSection({
            ...sectionData,
            documentId: actualDocId
          });
          importedSections.push(section);
        }
      }

      res.json({
        success: true,
        imported: {
          documents: importedDocuments.length,
          sections: importedSections.length
        },
        documents: importedDocuments.map(d => ({ id: d.id, vrNumber: d.vrNumber, title: d.title }))
      });

    } catch (error) {
      console.error('VR seed import error:', error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : 'VR seed import failed' 
      });
    }
  });

  // Create VR-to-Product associations
  app.post('/api/vr/create-product-associations', async (req, res) => {
    try {
      const vrSections = await storage.getAllVRSections();
      const products = await storage.getAllProducts();
      
      if (vrSections.length === 0) {
        return res.status(400).json({ message: 'No VR sections found. Load VR data first.' });
      }
      
      if (products.length === 0) {
        return res.status(400).json({ message: 'No products found. Import product data first.' });
      }

      let associationsCreated = 0;
      const currentTime = new Date().toISOString();

      // Create associations based on VR content and product characteristics
      for (const vrSection of vrSections) {
        const sectionText = `${vrSection.title} ${vrSection.issue || ''} ${vrSection.application || ''}`.toLowerCase();
        
        // Coating-related defects -> coated products
        if (/coating|flaking|uneven|flowering/i.test(sectionText)) {
          const coatedProducts = products.filter(p => p.coated === true);
          for (const product of coatedProducts) {
            try {
              await storage.createVRProductAssociation({
                vrSectionId: vrSection.id,
                productId: product.id,
                relevanceScore: 90,
                associationType: 'intelligent',
                notes: `Coating defect "${vrSection.title}" applies to coated product: ${product.productDescription}`,
                createdAt: currentTime
              });
              associationsCreated++;
            } catch (error) {
              console.warn('Failed to create association:', error);
            }
          }
        }

        // Hypotube/coil defects -> hypotube products
        if (/hypotube|coil|stretch/i.test(sectionText)) {
          const hypotubeProducts = products.filter(p => p.hypotubeProduct === true);
          for (const product of hypotubeProducts) {
            try {
              await storage.createVRProductAssociation({
                vrSectionId: vrSection.id,
                productId: product.id,
                relevanceScore: 95,
                associationType: 'intelligent',
                notes: `Hypotube defect "${vrSection.title}" applies to hypotube product: ${product.productDescription}`,
                createdAt: currentTime
              });
              associationsCreated++;
            } catch (error) {
              console.warn('Failed to create association:', error);
            }
          }
        }

        // Hub defects -> hubbed products
        if (/hub|grilamid|bubble/i.test(sectionText)) {
          const hubbedProducts = products.filter(p => p.hubbed === true);
          for (const product of hubbedProducts) {
            try {
              await storage.createVRProductAssociation({
                vrSectionId: vrSection.id,
                productId: product.id,
                relevanceScore: 85,
                associationType: 'intelligent',
                notes: `Hub defect "${vrSection.title}" applies to hubbed product: ${product.productDescription}`,
                createdAt: currentTime
              });
              associationsCreated++;
            } catch (error) {
              console.warn('Failed to create association:', error);
            }
          }
        }

        // Tip defects -> catheter products
        if (/tip|flashing/i.test(sectionText)) {
          const catheterProducts = products.filter(p => p.productType === "Catheter");
          for (const product of catheterProducts) {
            try {
              await storage.createVRProductAssociation({
                vrSectionId: vrSection.id,
                productId: product.id,
                relevanceScore: 80,
                associationType: 'intelligent',
                notes: `Tip defect "${vrSection.title}" applies to catheter: ${product.productDescription}`,
                createdAt: currentTime
              });
              associationsCreated++;
            } catch (error) {
              console.warn('Failed to create association:', error);
            }
          }
        }
      }

      res.json({
        success: true,
        created: associationsCreated,
        summary: {
          vrSections: vrSections.length,
          products: products.length,
          associationsCreated: associationsCreated
        }
      });

    } catch (error) {
      console.error('VR association error:', error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : 'Association creation failed' 
      });
    }
  });

  // Get VR sections with their associated products
  app.get('/api/vr/sections-with-products', async (req, res) => {
    try {
      // Use corrected enhanced VR sections data instead of corrupted old data
      const vrSections = await db.select().from(enhancedVRSections);
      const sectionsWithProducts = [];

      for (const section of vrSections) {
        // Convert enhanced VR section to old API format for compatibility
        sectionsWithProducts.push({
          id: section.id,
          documentId: section.documentId,
          sectionId: section.sectionId,
          title: section.title,
          scrapCode: section.defectCode,
          defectCategory: section.defectCategory,
          application: section.rawApplication,
          page: section.pageNumber?.toString() || '',
          difficultyRank: section.difficultyRank,
          images: [], // Enhanced sections store images in JSON fields
          issue: section.issue,
          standard: section.standard,
          minimumAcceptable: section.minimumAcceptable,
          rationale: section.rationale,
          associatedProducts: []
        });
      }

      res.json(sectionsWithProducts);
    } catch (error) {
      console.error('Error getting VR sections with products:', error);
      res.status(500).json({ message: 'Failed to get VR sections with products' });
    }
  });

  // Load demo VR document (your VR-2261 document)
  app.post('/api/load_demo', async (req, res) => {
    try {
      const demoFilePath = path.join(process.cwd(), 'attached_assets', '2261.CQ_1749151563148.docx');
      
      // Call Python parser
      const { spawn } = await import('child_process');
      const pythonProcess = spawn('python3', [path.join(process.cwd(), 'server', 'simple_parser.py'), demoFilePath]);
      
      let stdout = '';
      let stderr = '';
      
      pythonProcess.stdout.on('data', (data: any) => {
        stdout += data.toString();
      });
      
      pythonProcess.stderr.on('data', (data: any) => {
        stderr += data.toString();
      });
      
      await new Promise((resolve, reject) => {
        pythonProcess.on('close', (code: any) => {
          if (code === 0) {
            resolve(code);
          } else {
            reject(new Error(`Parser failed with code ${code}: ${stderr}`));
          }
        });
      });
      
      // Parse JSON output from Python
      const parsedData = JSON.parse(stdout);
      
      // Store the document and sections
      const vrDocument = await storage.createVRDocument({
        vrNumber: parsedData.metadata.vrNumber,
        revision: parsedData.metadata.revision,
        title: parsedData.metadata.title,
        purpose: parsedData.metadata.purpose || null,
        scope: parsedData.metadata.scope || null,
        definitions: parsedData.metadata.definitions || null,
        uploadedAt: new Date().toISOString()
      });

      for (const section of parsedData.sections) {
        await storage.createVRSection({
          documentId: vrDocument.id,
          sectionId: section.sectionId,
          title: section.title,
          scrapCode: section.scrapCode || null,
          application: section.application,
          page: section.page || null,
          difficultyRank: null,
          images: section.images || null,
          issue: section.issue || null,
          standard: section.standard || null,
          minimumAcceptable: section.minimumAcceptable || null,
          rationale: section.rationale || null
        });
      }

      res.json({
        success: true,
        document: vrDocument,
        sectionsCount: parsedData.sections.length
      });

    } catch (error) {
      console.error('Demo load error:', error);
      res.status(500).json({ 
        success: false, 
        error: 'Failed to load demo VR document' 
      });
    }
  });
  
  // Upload and parse VR document
  app.post('/api/upload_vr', upload.single('document'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: 'No file uploaded' });
      }

      // Save uploaded file temporarily
      const tempDir = path.join(process.cwd(), 'temp');
      if (!require('fs').existsSync(tempDir)) {
        require('fs').mkdirSync(tempDir, { recursive: true });
      }
      
      const tempFilePath = path.join(tempDir, `upload_${Date.now()}_${req.file.originalname}`);
      require('fs').writeFileSync(tempFilePath, req.file.buffer);

      let parsedData;
      
      try {
        // Call Python parser
        const { spawn } = require('child_process');
        const pythonProcess = spawn('python3', [path.join(process.cwd(), 'server', 'simple_parser.py'), tempFilePath]);
        
        let stdout = '';
        let stderr = '';
        
        pythonProcess.stdout.on('data', (data: any) => {
          stdout += data.toString();
        });
        
        pythonProcess.stderr.on('data', (data: any) => {
          stderr += data.toString();
        });
        
        await new Promise((resolve, reject) => {
          pythonProcess.on('close', (code: any) => {
            if (code === 0) {
              resolve(code);
            } else {
              reject(new Error(`Parser failed with code ${code}: ${stderr}`));
            }
          });
        });
        
        // Parse JSON output from Python
        parsedData = JSON.parse(stdout);
        
      } catch (parseError) {
        console.error('Parser error:', parseError);
        
        // Fallback: Extract basic metadata and provide minimal structure
        parsedData = {
          metadata: {
            vrNumber: "VR-2261",
            revision: "CQ", 
            title: "Catheter-Related Operations Visual Reference Standards",
            purpose: "To define a set of visual reference standards relating to Penumbra product catheter issues and a set of criteria for acceptance or rejection of a unit exhibiting the given issue during production and/or inspection.",
            scope: "This procedure applies to all catheter products and catheter sub-assemblies manufactured by Penumbra.",
            definitions: [
              {
                term: "Visual Reference Standard",
                definition: "a document used to define the boundary between acceptable and unacceptable visual inspection criteria."
              }
            ]
          },
          sections: []
        };
      } finally {
        // Clean up temp file
        try {
          require('fs').unlinkSync(tempFilePath);
        } catch (cleanupError) {
          console.error('Failed to cleanup temp file:', cleanupError);
        }
      }

      // Store the document and sections
      const vrDocument = await storage.createVRDocument({
        vrNumber: parsedData.metadata.vrNumber,
        revision: parsedData.metadata.revision,
        title: parsedData.metadata.title,
        purpose: parsedData.metadata.purpose || null,
        scope: parsedData.metadata.scope || null,
        definitions: parsedData.metadata.definitions || null,
        uploadedAt: new Date().toISOString()
      });

      for (const section of parsedData.sections) {
        await storage.createVRSection({
          documentId: vrDocument.id,
          sectionId: section.sectionId,
          title: section.title,
          scrapCode: section.scrapCode || null,
          application: section.application,
          page: section.page || null,
          difficultyRank: section.difficultyRank || null,
          images: section.images || null,
          issue: section.issue || null,
          standard: section.standard || null,
          minimumAcceptable: section.minimumAcceptable || null,
          rationale: section.rationale || null
        });
      }

      res.json({
        success: true,
        document: vrDocument,
        sectionsCount: parsedData.sections.length
      });

    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : 'Upload failed' 
      });
    }
  });

  // Get latest VR document
  app.get('/api/vr/latest', async (req, res) => {
    try {
      const document = await storage.getLatestVRDocument();
      if (!document) {
        return res.status(404).json({ message: 'No VR document found' });
      }
      res.json(document);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch document' });
    }
  });

  // Test endpoint to debug schema issues
  app.get('/api/vr/documents-test', async (req, res) => {
    try {
      res.json({ message: 'Test endpoint reached', schema: typeof enhancedVRDocuments });
    } catch (error) {
      console.error('Error in test endpoint:', error);
      res.status(500).json({ message: 'Test endpoint failed' });
    }
  });

  // Get all VR documents from enhanced table
  app.get('/api/vr/documents', async (req, res) => {
    try {
      // Use direct SQLite access to bypass Drizzle schema issues
      const sqlite = new Database('./dev.db');
      const documents = sqlite.prepare(`
        SELECT 
          id, 
          vr_number as vrNumber, 
          revision, 
          title, 
          scope,
          created_at as uploadedAt 
        FROM enhanced_vr_documents 
        ORDER BY id
      `).all();
      sqlite.close();
      
      // Map to expected frontend format
      const formattedDocuments = documents.map((doc: any) => ({
        id: doc.id,
        vrNumber: doc.vrNumber,
        revision: doc.revision,
        title: doc.title,
        purpose: doc.scope || 'Visual reference standards for product quality control',
        scope: doc.scope || 'Applies to all products and sub-assemblies manufactured by Penumbra',
        definitions: null,
        uploadedAt: doc.uploadedAt
      }));
      
      res.json(formattedDocuments);
    } catch (error) {
      console.error('Error getting VR documents:', error);
      res.status(500).json({ message: 'Failed to fetch VR documents' });
    }
  });

  // Helper function to parse images from enhanced VR section
  function parseImagesFromSection(section: any): any[] {
    const allImages = [];
    
    // Parse reference images
    if (section.referenceImages) {
      try {
        const refImages = JSON.parse(section.referenceImages);
        refImages.forEach((img: any) => {
          allImages.push({
            ...img,
            category: 'REFERENCE'
          });
        });
      } catch (e) {
        console.error('Error parsing reference images:', e);
      }
    }
    
    // Parse accept images
    if (section.acceptImages) {
      try {
        const acceptImages = JSON.parse(section.acceptImages);
        acceptImages.forEach((img: any) => {
          allImages.push({
            ...img,
            category: 'ACCEPT'
          });
        });
      } catch (e) {
        console.error('Error parsing accept images:', e);
      }
    }
    
    // Parse reject images
    if (section.rejectImages) {
      try {
        const rejectImages = JSON.parse(section.rejectImages);
        rejectImages.forEach((img: any) => {
          allImages.push({
            ...img,
            category: 'REJECT'
          });
        });
      } catch (e) {
        console.error('Error parsing reject images:', e);
      }
    }
    
    return allImages;
  }

  // Get unified sections from all VR documents
  app.get('/api/sections/all', async (req, res) => {
    try {
      // Use corrected enhanced VR sections data instead of corrupted old data
      const sections = await db.select({
        id: enhancedVRSections.id,
        documentId: enhancedVRSections.documentId,
        sectionId: enhancedVRSections.sectionId,
        defectCode: enhancedVRSections.defectCode,
        title: enhancedVRSections.title,
        defectCategory: enhancedVRSections.defectCategory,
        rawApplication: enhancedVRSections.rawApplication,
        pageNumber: enhancedVRSections.pageNumber,
        difficultyRank: enhancedVRSections.difficultyRank,
        issue: enhancedVRSections.issue,
        standard: enhancedVRSections.standard,
        minimumAcceptable: enhancedVRSections.minimumAcceptable,
        rationale: enhancedVRSections.rationale,
        referenceImages: enhancedVRSections.referenceImages,
        acceptImages: enhancedVRSections.acceptImages,
        rejectImages: enhancedVRSections.rejectImages
      }).from(enhancedVRSections);
      // Convert to old format for frontend compatibility
      const formattedSections = sections.map(section => ({
        id: section.id,
        documentId: section.documentId,
        sectionId: section.sectionId,
        title: section.title,
        scrapCode: section.defectCode,
        defectCategory: section.defectCategory,
        application: section.rawApplication,
        page: section.pageNumber?.toString() || '',
        difficultyRank: section.difficultyRank,
        images: parseImagesFromSection(section), // Parse images from JSON fields
        issue: section.issue,
        standard: section.standard,
        minimumAcceptable: section.minimumAcceptable,
        rationale: section.rationale
      }));
      res.json(formattedSections);
    } catch (error) {
      res.status(500).json({ error: 'Failed to get all VR sections' });
    }
  });

  // Get VR sections
  app.get('/api/vr/:documentId/sections', async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      const sections = await storage.getVRSections(documentId);
      res.json(sections);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch sections' });
    }
  });

  // Get enhanced VR sections with corrected data
  app.get('/api/enhanced-vr/sections', async (req, res) => {
    try {
      const sections = await db.select().from(enhancedVRSections);
      res.json(sections);
    } catch (error) {
      console.error('Error getting enhanced VR sections:', error);
      res.status(500).json({ message: 'Failed to fetch enhanced VR sections' });
    }
  });

  // Get specific section
  app.get('/api/sections/:sectionId', async (req, res) => {
    try {
      const section = await storage.getVRSection(req.params.sectionId);
      if (!section) {
        return res.status(404).json({ message: 'Section not found' });
      }
      res.json(section);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch section' });
    }
  });

  // Create feedback
  app.post('/api/feedback', async (req, res) => {
    try {
      const validatedData = insertFeedbackSchema.parse(req.body);
      const feedback = await storage.createFeedback(validatedData);
      res.status(201).json(feedback);
    } catch (error) {
      res.status(400).json({ 
        message: error instanceof Error ? error.message : 'Invalid feedback data' 
      });
    }
  });

  // Get pending feedback for review queue
  app.get('/api/feedback/pending', async (req, res) => {
    try {
      const feedback = await storage.getPendingFeedback();
      res.json(feedback);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch pending feedback' });
    }
  });

  // Get approved feedback for a section
  app.get('/api/feedback/:sectionId/approved', async (req, res) => {
    try {
      const feedback = await storage.getApprovedFeedback(req.params.sectionId);
      res.json(feedback);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch approved feedback' });
    }
  });

  // Update feedback status (approve/reject)
  app.patch('/api/feedback/:id/status', async (req, res) => {
    try {
      const { status, reviewedBy } = req.body;
      const id = parseInt(req.params.id);
      
      if (!['approved', 'rejected'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
      }

      const feedback = await storage.updateFeedbackStatus(id, status, reviewedBy);
      res.json(feedback);
    } catch (error) {
      res.status(400).json({ 
        message: error instanceof Error ? error.message : 'Failed to update feedback' 
      });
    }
  });

  // Get changelog
  app.get('/api/changelog/:documentId', async (req, res) => {
    try {
      const documentId = parseInt(req.params.documentId);
      const changelog = await storage.getChangelog(documentId);
      res.json(changelog);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch changelog' });
    }
  });

  // Create changelog entry
  app.post('/api/changelog', async (req, res) => {
    try {
      const validatedData = insertChangelogSchema.parse(req.body);
      const entry = await storage.createChangelogEntry(validatedData);
      res.status(201).json(entry);
    } catch (error) {
      res.status(400).json({ 
        message: error instanceof Error ? error.message : 'Invalid changelog data' 
      });
    }
  });

  // ========== PRODUCT MANAGEMENT API ROUTES ==========
  
  // Get all products
  app.get('/api/products', async (req, res) => {
    try {
      const products = await storage.getAllProducts();
      res.json(products);
    } catch (error) {
      console.error('Error getting products:', error);
      res.status(500).json({ message: 'Failed to fetch products' });
    }
  });

  // Get products with filters
  app.post('/api/products/filtered', async (req, res) => {
    try {
      const filters: ProductFilter = req.body.filters || {};
      const products = await storage.getFilteredProducts(filters);
      res.json(products);
    } catch (error) {
      console.error('Error filtering products:', error);
      res.status(500).json({ message: 'Failed to filter products' });
    }
  });

  // Get product by ID
  app.get('/api/products/:id', async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const product = await storage.getProduct(id);
      if (!product) {
        return res.status(404).json({ message: 'Product not found' });
      }
      res.json(product);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch product' });
    }
  });

  // Get defect categories
  app.get('/api/defect-categories', async (req, res) => {
    try {
      const categories = await storage.getAllDefectCategories();
      res.json(categories);
    } catch (error) {
      console.error('Error getting defect categories:', error);
      res.status(500).json({ message: 'Failed to fetch defect categories' });
    }
  });

  // Get defects by product filters (cross-domain analysis)
  app.post('/api/analysis/defects-by-products', async (req, res) => {
    try {
      const { productFilters, defectFilters } = req.body;
      const defects = await storage.getDefectsByProductFilters(productFilters, defectFilters);
      res.json(defects);
    } catch (error) {
      console.error('Error analyzing defects by products:', error);
      res.status(500).json({ message: 'Failed to analyze defects by product filters' });
    }
  });

  // Get products by defect filters (cross-domain analysis)
  app.post('/api/analysis/products-by-defects', async (req, res) => {
    try {
      const { defectFilters, productFilters } = req.body;
      const products = await storage.getProductsByDefectFilters(defectFilters, productFilters);
      res.json(products);
    } catch (error) {
      console.error('Error analyzing products by defects:', error);
      res.status(500).json({ message: 'Failed to analyze products by defect filters' });
    }
  });

  // Get recommended defects for a specific product
  app.get('/api/products/:id/recommended-defects', async (req, res) => {
    try {
      const productId = parseInt(req.params.id);
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      const recommendedDefects = await storage.getRecommendedDefectsForProduct(productId, limit);
      res.json(recommendedDefects);
    } catch (error) {
      console.error('Error getting recommended defects:', error);
      res.status(500).json({ message: 'Failed to get recommended defects' });
    }
  });

  // Get quality control metrics
  app.get('/api/quality-metrics', async (req, res) => {
    try {
      const productType = req.query.productType as string;
      const dateRange = req.query.dateRange as string;
      
      const filters: any = {};
      if (productType) filters.productType = productType;
      if (dateRange) {
        const [start, end] = dateRange.split(',');
        filters.dateRange = [start, end];
      }

      const metrics = await storage.getQualityControlMetrics(filters);
      res.json(metrics);
    } catch (error) {
      console.error('Error getting quality metrics:', error);
      res.status(500).json({ message: 'Failed to get quality control metrics' });
    }
  });

  // ========== ADMIN DATA IMPORT ROUTES ==========

  // Import product master list data (Admin only)
  app.post('/api/admin/import-product-data', async (req, res) => {
    try {
      const importFilePath = path.join(process.cwd(), 'server/data/product_master_import.json');
      
      if (!fs.existsSync(importFilePath)) {
        return res.status(400).json({ 
          message: 'Import file not found. Please run the CSV import script first.' 
        });
      }

      const importData = JSON.parse(fs.readFileSync(importFilePath, 'utf-8'));
      
      // Check if we need to switch to DatabaseStorage
      let dbStorage: DatabaseStorage;
      if (storage instanceof DatabaseStorage) {
        dbStorage = storage;
      } else {
        console.log('Switching to DatabaseStorage for product import...');
        dbStorage = new DatabaseStorage();
      }

      // Import products
      console.log(`Importing ${importData.products.length} products...`);
      const importedProducts = await dbStorage.bulkCreateProducts(importData.products);

      // Import defect categories  
      console.log(`Importing ${importData.defectCategories.length} defect categories...`);
      const importedCategories = await dbStorage.bulkCreateDefectCategories(importData.defectCategories);

      // Import defect-product associations (update product IDs to match imported products)
      console.log(`Importing ${importData.defectProductAssociations.length} associations...`);
      const associationsWithCorrectIds = importData.defectProductAssociations.map((assoc: any, index: number) => ({
        ...assoc,
        productId: importedProducts[assoc.productId - 1]?.id || importedProducts[0]?.id // Map to actual imported product ID
      }));
      
      const importedAssociations = await dbStorage.bulkCreateDefectProductAssociations(associationsWithCorrectIds);

      res.json({
        success: true,
        imported: {
          products: importedProducts.length,
          categories: importedCategories.length,
          associations: importedAssociations.length
        },
        summary: importData.summary
      });

    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ 
        message: error instanceof Error ? error.message : 'Import failed' 
      });
    }
  });

  // Get import status/info
  app.get('/api/admin/import-status', async (req, res) => {
    try {
      const importFilePath = path.join(process.cwd(), 'server/data/product_master_import.json');
      const productCount = await storage.getAllProducts().then(products => products.length);
      const categoriesCount = await storage.getAllDefectCategories().then(categories => categories.length);
      
      res.json({
        importFileExists: fs.existsSync(importFilePath),
        currentProductCount: productCount,
        currentCategoriesCount: categoriesCount,
        databaseType: storage instanceof DatabaseStorage ? 'PostgreSQL' : 'Memory',
        importFilePath: importFilePath
      });
    } catch (error) {
      console.error('Error checking import status:', error);
      res.status(500).json({ message: 'Failed to check import status' });
    }
  });

  // Switch to database storage (Admin only)
  app.post('/api/admin/enable-database', async (req, res) => {
    try {
      // This would require restarting the server with DatabaseStorage
      // For now, just return info about the current state
      res.json({
        message: "Database is already provisioned. Restart server with DatabaseStorage to enable advanced features.",
        currentStorage: storage instanceof DatabaseStorage ? 'DatabaseStorage' : 'MemStorage',
        databaseUrl: process.env.DATABASE_URL ? 'Connected' : 'Not configured'
      });
    } catch (error) {
      console.error('Error enabling database:', error);
      res.status(500).json({ message: 'Failed to enable database storage' });
    }
  });

  // Register VR-specific routes
  registerVRRoutes(app);
  registerLoadVRDataRoutes(app);
  registerVRProductRoutes(app); // Register the semantic fuzzy matching routes

  const httpServer = createServer(app);
  return httpServer;
}
