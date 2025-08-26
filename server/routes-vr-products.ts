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

      // Use in-memory storage instead of database
      const allVRSections = await storage.getAllVRSections();
      const allProducts = await storage.getAllProducts();
      
      // Find section by ID or sectionId string
      const section = allVRSections.find(s => 
        s.id.toString() === sectionIdentifier || 
        s.sectionId === sectionIdentifier
      );

      if (!section) {
        return res.status(404).json({ message: 'VR section not found' });
      }
      
      // True fuzzy matching based on text similarity
      if (section.application) {
        const { FuzzyMatcher } = await import('./fuzzy-matcher');
        let matches = FuzzyMatcher.fuzzyMatchProducts(section.application, allProducts);
        matches = FuzzyMatcher.applyExclusions(section.application, matches);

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
          similarity: Math.round(match.similarity * 100),
          reasoning: match.reasoning
        }));

        console.log(`🔍 Fuzzy Match for "${sectionIdentifier}":
        📝 Application: "${section.application.substring(0, 60)}..."
        📊 ${result.length} products with similarity > 10%
        📈 Top similarity: ${result[0]?.similarity || 0}%
        `);

        res.json(result);
      } else {
        // Fallback: return all products if no application text
        const result = allProducts.map(product => ({
          ...product,
          relevanceScore: 30,
          associationType: 'fallback',
          notes: 'No application text available - showing all products',
          matchValue: 'N/A'
        }));
        res.json(result);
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