import type { Express } from "express";
import { storage } from "./storage";
import { SemanticApplicationParser } from "./semantic-application-parser";

export function registerVRProductRoutes(app: Express) {
  
  // Get products associated with a specific VR section
  app.get('/api/vr/sections/:sectionId/products', async (req, res) => {
    try {
      const sectionIdentifier = req.params.sectionId;
      
      if (!sectionIdentifier) {
        return res.status(400).json({ message: 'Invalid section ID' });
      }

      // Use enhanced VR sections from database and products from storage
      try {
        const { db } = await import("./db");
        const { enhancedVRSections } = await import("@shared/schema");
        
        console.log('🔄 Loading enhanced VR sections from database...');
        const allVRSections = await db.select().from(enhancedVRSections);
        const allProducts = await storage.getAllProducts();
        
        console.log(`📊 Loaded ${allVRSections.length} VR sections, ${allProducts.length} products`);
        
        // Debug: log available sections
        console.log(`🔍 Looking for section: "${sectionIdentifier}"`);
        console.log(`📚 Available sections: ${allVRSections.slice(0, 3).map(s => `${s.id}:${s.sectionId}`).join(', ')}...`);
        
        // Find section by ID or sectionId string
        const section = allVRSections.find(s => 
          s.id.toString() === sectionIdentifier || 
          s.sectionId === sectionIdentifier
        );

        if (!section) {
          console.log(`❌ Section "${sectionIdentifier}" not found in ${allVRSections.length} sections`);
          return res.status(404).json({ message: 'VR section not found' });
        }
        
        console.log(`✅ Found section: ${section.sectionId} - ${section.title}`);
      
      // Smart logic-based matching that understands VR application rules
      const applicationText = section.rawApplication || section.application;
      if (applicationText) {
        const { SmartProductMatcher } = await import('./smart-product-matcher');
        const matches = SmartProductMatcher.getMatchingProducts(applicationText, allProducts);

        const result = matches.map(match => ({
          id: match.product.id,
          documentNumber: match.product.documentNumber,
          productDescription: match.product.productDescription,
          productType: match.product.productType,
          productSubType: match.product.productSubType,
          hypotubeProduct: match.product.hypotubeProduct,
          hubbed: match.product.hubbed,
          hubType: match.product.hubType,
          coated: match.product.coated,
          coatingApplication: match.product.coatingApplication,
          dilator: match.product.dilator,
          createdAt: match.product.createdAt,
          confidence: match.confidence,
          matchType: match.matchType,
          reasoning: match.reasoning
        }));

        console.log(`🎯 Smart Match for "${sectionIdentifier}":
        📝 Application: "${applicationText}"
        📊 ${result.length} products matched
        📈 Top confidence: ${result[0]?.confidence || 0}%
        `);

        res.json(result);
      } else {
        // No application text - return empty array (no fallback)
        console.log(`❌ No application text for "${sectionIdentifier}" - no matches`);
        res.json([]);
      }
      } catch (dbError) {
        console.error('Database error loading VR sections:', dbError);
        return res.status(500).json({ message: 'Failed to load VR section data' });
      }
    } catch (error) {
      console.error('Error getting VR section products:', error);
      res.status(500).json({ message: 'Failed to get VR section products' });
    }
  });

  // Get VR sections associated with a specific product
  app.get('/api/products/:productId/vr-sections', async (req, res) => {
    try {
      const productId = parseInt(req.params.productId);
      
      if (isNaN(productId)) {
        return res.status(400).json({ message: 'Invalid product ID' });
      }

      const { db } = await import("./db");
      const { vrProductAssociations, vrSections } = await import("@shared/schema");
      const { eq, desc } = await import("drizzle-orm");

      const result = await db
        .select({
          id: vrSections.id,
          documentId: vrSections.documentId,
          sectionId: vrSections.sectionId,
          title: vrSections.title,
          scrapCode: vrSections.scrapCode,
          application: vrSections.application,
          page: vrSections.page,
          difficultyRank: vrSections.difficultyRank,
          issue: vrSections.issue,
          standard: vrSections.standard,
          minimumAcceptable: vrSections.minimumAcceptable,
          rationale: vrSections.rationale,
          defectCategory: vrSections.defectCategory,
          relevanceScore: vrProductAssociations.relevanceScore,
          associationType: vrProductAssociations.associationType,
          notes: vrProductAssociations.notes
        })
        .from(vrProductAssociations)
        .innerJoin(vrSections, eq(vrProductAssociations.vrSectionId, vrSections.id))
        .where(eq(vrProductAssociations.productId, productId))
        .orderBy(desc(vrProductAssociations.relevanceScore));

      res.json(result);
    } catch (error) {
      console.error('Error getting product VR sections:', error);
      res.status(500).json({ message: 'Failed to get product VR sections' });
    }
  });

  // Get association summary statistics
  app.get('/api/vr/association-stats', async (req, res) => {
    try {
      const { db } = await import("./db");
      const { sql } = await import("drizzle-orm");

      const stats = await db.execute(sql`
        SELECT 
          COUNT(DISTINCT vpa.vr_section_id) as total_vr_sections,
          COUNT(DISTINCT vpa.product_id) as total_products,
          COUNT(*) as total_associations,
          AVG(vpa.relevance_score) as avg_relevance_score,
          COUNT(CASE WHEN vpa.relevance_score >= 90 THEN 1 END) as high_relevance_associations,
          COUNT(CASE WHEN vpa.association_type = 'intelligent' THEN 1 END) as intelligent_associations
        FROM vr_product_associations vpa
      `);

      res.json(stats.rows[0]);
    } catch (error) {
      console.error('Error getting association stats:', error);
      res.status(500).json({ message: 'Failed to get association statistics' });
    }
  });
}