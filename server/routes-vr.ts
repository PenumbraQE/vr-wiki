import type { Express } from "express";
import { storage } from "./storage";
import fs from "fs";
import path from "path";

export function registerVRRoutes(app: Express) {
  
  // Load VR seed data (documents and sections)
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
      console.log(`Importing ${seedData.vrDocuments.length} VR documents...`);
      const importedDocuments = [];
      for (const docData of seedData.vrDocuments) {
        const doc = await storage.createVRDocument(docData);
        importedDocuments.push(doc);
      }

      // Import VR sections
      console.log(`Importing ${seedData.vrSections.length} VR sections...`);
      const importedSections = [];
      for (const sectionData of seedData.vrSections) {
        // Map documentId to actual imported document ID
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

  // Create VR-to-Product associations based on intelligent matching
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

      const associations = [];
      const currentTime = new Date().toISOString();

      // Define association rules based on VR content and product characteristics
      const associationRules = [
        {
          vrSectionPattern: /coating/i,
          productFilter: (p: any) => p.coated === true,
          relevanceScore: 90,
          notes: "Coating-related defect applies to coated products"
        },
        {
          vrSectionPattern: /hypotube|coil/i,
          productFilter: (p: any) => p.hypotubeProduct === true,
          relevanceScore: 95,
          notes: "Hypotube/coil defect applies to hypotube products"
        },
        {
          vrSectionPattern: /hub|grilamid|bubble/i,
          productFilter: (p: any) => p.hubbed === true,
          relevanceScore: 85,
          notes: "Hub-related defect applies to hubbed products"
        },
        {
          vrSectionPattern: /catheter|tip/i,
          productFilter: (p: any) => p.productType === "Catheter",
          relevanceScore: 80,
          notes: "Catheter defect applies to catheter products"
        },
        {
          vrSectionPattern: /dilator/i,
          productFilter: (p: any) => p.dilator === true,
          relevanceScore: 75,
          notes: "Dilator defect applies to dilator products"
        }
      ];

      // Create associations
      for (const vrSection of vrSections) {
        const sectionText = `${vrSection.title} ${vrSection.issue || ''} ${vrSection.application || ''}`.toLowerCase();
        
        for (const rule of associationRules) {
          if (rule.vrSectionPattern.test(sectionText)) {
            const applicableProducts = products.filter(rule.productFilter);
            
            for (const product of applicableProducts) {
              const association = {
                vrSectionId: vrSection.id,
                productId: product.id,
                relevanceScore: rule.relevanceScore,
                associationType: 'intelligent' as const,
                notes: `${rule.notes} - ${vrSection.title} → ${product.productDescription}`,
                createdAt: currentTime
              };
              associations.push(association);
            }
          }
        }
      }

      // Bulk create associations using storage
      const dbStorage = storage as any; // Cast to access bulk methods
      if (dbStorage.bulkCreateVRProductAssociations) {
        const createdAssociations = await dbStorage.bulkCreateVRProductAssociations(associations);
        
        res.json({
          success: true,
          created: createdAssociations.length,
          associations: associations.length,
          summary: {
            vrSections: vrSections.length,
            products: products.length,
            associationsCreated: createdAssociations.length
          }
        });
      } else {
        // Fallback: create individually
        let created = 0;
        for (const assoc of associations) {
          try {
            await storage.createVRProductAssociation(assoc);
            created++;
          } catch (error) {
            console.warn('Association creation failed:', error);
          }
        }
        
        res.json({
          success: true,
          created: created,
          associations: associations.length
        });
      }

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
      const vrSections = await storage.getAllVRSections();
      const sectionsWithProducts = [];

      for (const section of vrSections) {
        const associatedProducts = await storage.getVRSectionProducts(section.id);
        sectionsWithProducts.push({
          ...section,
          associatedProducts: associatedProducts || []
        });
      }

      res.json(sectionsWithProducts);
    } catch (error) {
      console.error('Error getting VR sections with products:', error);
      res.status(500).json({ message: 'Failed to get VR sections with products' });
    }
  });

  // Get products associated with a specific VR section
  app.get('/api/vr/sections/:sectionId/products', async (req, res) => {
    try {
      const sectionId = parseInt(req.params.sectionId);
      const products = await storage.getVRSectionProducts(sectionId);
      
      res.json(products || []);
    } catch (error) {
      console.error('Error getting VR section products:', error);
      res.status(500).json({ message: 'Failed to get VR section products' });
    }
  });

  // Get VR sections associated with a specific product
  app.get('/api/products/:productId/vr-sections', async (req, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const vrSections = await storage.getProductVRSections(productId);
      
      res.json(vrSections || []);
    } catch (error) {
      console.error('Error getting product VR sections:', error);
      res.status(500).json({ message: 'Failed to get product VR sections' });
    }
  });
}