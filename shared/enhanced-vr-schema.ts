import { pgTable, text, serial, integer, boolean, jsonb, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

/**
 * Enhanced VR Schema Design for VR-2262 and VR-29053
 * Focuses on consistent structure and better product associations
 */

// Enhanced VR Documents with better categorization
export const enhancedVRDocuments = pgTable("enhanced_vr_documents", {
  id: serial("id").primaryKey(),
  vrNumber: text("vr_number").notNull(),
  revision: text("revision").notNull(),
  title: text("title").notNull(),
  documentType: text("document_type").notNull(), // 'hub_issues', 'glue_on_hub', etc.
  scope: text("scope"),
  createdAt: text("created_at").notNull(),
});

// Enhanced VR Sections with better key-value structure
export const enhancedVRSections = pgTable("enhanced_vr_sections", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull(),
  
  // Key identifiers
  sectionId: text("section_id").notNull().unique(), // e.g., "vr2262_sink_mark"
  defectCode: text("defect_code"), // e.g., "SINK_MARK", "HUB_CRACK"
  scrapCode: text("scrap_code"), // e.g., "302", "307"
  pageNumber: integer("page_number").notNull(),
  
  // Core defect information
  title: text("title").notNull(),
  defectCategory: text("defect_category").notNull(), // 'visual_defects', 'structural_damage', etc.
  severityLevel: integer("severity_level").notNull(), // 1=Low, 2=Medium, 3=High
  
  // Application parsing - structured format
  rawApplication: text("raw_application").notNull(), // Original text
  parsedApplications: jsonb("parsed_applications").$type<Array<{
    type: 'specific_product' | 'product_category' | 'all_products';
    value: string;
    normalized: string;
  }>>(),
  
  // Defect criteria
  issue: text("issue").notNull(),
  standard: text("standard").notNull(),
  minimumAcceptable: text("minimum_acceptable"),
  rationale: text("rationale").notNull(),
  
  // Images with proper categorization
  referenceImages: jsonb("reference_images").$type<Array<{
    src: string;
    alt: string;
    label: string;
    type: 'reference' | 'example';
  }>>(),
  acceptImages: jsonb("accept_images").$type<Array<{
    src: string;
    alt: string;
    label: string;
    criteria: string;
  }>>(),
  rejectImages: jsonb("reject_images").$type<Array<{
    src: string;
    alt: string;
    label: string;
    criteria: string;
  }>>(),
  
  // Metadata
  difficultyRank: integer("difficulty_rank"),
  extractionConfidence: integer("extraction_confidence").default(100), // How confident we are in the extraction
  lastUpdated: text("last_updated").notNull(),
}, (table) => ({
  defectCodeIdx: index("idx_enhanced_defect_code").on(table.defectCode),
  scrapCodeIdx: index("idx_enhanced_scrap_code").on(table.scrapCode),
  categoryIdx: index("idx_enhanced_category").on(table.defectCategory),
  pageIdx: index("idx_enhanced_page").on(table.pageNumber),
}));

// Enhanced Product Associations with better matching logic
export const enhancedVRProductAssociations = pgTable("enhanced_vr_product_associations", {
  id: serial("id").primaryKey(),
  vrSectionId: integer("vr_section_id").notNull().references(() => enhancedVRSections.id),
  productId: integer("product_id").notNull(),
  
  // Association metadata
  matchType: text("match_type").notNull(), // 'direct_sa_match', 'category_match', 'characteristic_match'
  matchValue: text("match_value"), // What specifically matched (SA number, category, etc.)
  relevanceScore: integer("relevance_score").notNull().default(100), // 1-100
  confidenceLevel: integer("confidence_level").notNull().default(100), // How confident we are in this association
  
  // Association reasoning
  reasoning: text("reasoning"), // Why this association was made
  notes: text("notes"),
  
  // Validation
  isValidated: boolean("is_validated").default(false),
  validatedBy: text("validated_by"),
  validatedAt: text("validated_at"),
  
  createdAt: text("created_at").notNull(),
}, (table) => ({
  vrSectionIdx: index("idx_enhanced_vr_section").on(table.vrSectionId),
  productIdx: index("idx_enhanced_product").on(table.productId),
  matchTypeIdx: index("idx_enhanced_match_type").on(table.matchType),
  relevanceIdx: index("idx_enhanced_relevance").on(table.relevanceScore),
}));

// Defect code mapping for consistent categorization
export const defectCodeMappings = pgTable("defect_code_mappings", {
  id: serial("id").primaryKey(),
  defectCode: text("defect_code").notNull().unique(),
  displayName: text("display_name").notNull(),
  category: text("category").notNull(),
  severityLevel: integer("severity_level").notNull(),
  description: text("description"),
  applicableProductTypes: jsonb("applicable_product_types").$type<string[]>(),
});

// Application parsing rules for better product matching
export const applicationParsingRules = pgTable("application_parsing_rules", {
  id: serial("id").primaryKey(),
  pattern: text("pattern").notNull(), // Regex or text pattern
  patternType: text("pattern_type").notNull(), // 'regex', 'contains', 'exact'
  matchType: text("match_type").notNull(), // 'specific_product', 'product_category', 'characteristic'
  productFilter: jsonb("product_filter").$type<{
    productTypes?: string[];
    characteristics?: string[];
    saNumbers?: string[];
    exclusions?: string[];
  }>(),
  priority: integer("priority").default(100), // Higher priority rules apply first
  isActive: boolean("is_active").default(true),
});

// Relations
export const enhancedVRDocumentsRelations = relations(enhancedVRDocuments, ({ many }) => ({
  sections: many(enhancedVRSections),
}));

export const enhancedVRSectionsRelations = relations(enhancedVRSections, ({ one, many }) => ({
  document: one(enhancedVRDocuments, {
    fields: [enhancedVRSections.documentId],
    references: [enhancedVRDocuments.id],
  }),
  productAssociations: many(enhancedVRProductAssociations),
}));

export const enhancedVRProductAssociationsRelations = relations(enhancedVRProductAssociations, ({ one }) => ({
  vrSection: one(enhancedVRSections, {
    fields: [enhancedVRProductAssociations.vrSectionId],
    references: [enhancedVRSections.id],
  }),
}));

// Insert schemas
export const insertEnhancedVRDocumentSchema = createInsertSchema(enhancedVRDocuments).omit({
  id: true,
});

export const insertEnhancedVRSectionSchema = createInsertSchema(enhancedVRSections).omit({
  id: true,
});

export const insertEnhancedVRProductAssociationSchema = createInsertSchema(enhancedVRProductAssociations).omit({
  id: true,
});

export const insertDefectCodeMappingSchema = createInsertSchema(defectCodeMappings).omit({
  id: true,
});

export const insertApplicationParsingRuleSchema = createInsertSchema(applicationParsingRules).omit({
  id: true,
});

// Types
export type EnhancedVRDocument = typeof enhancedVRDocuments.$inferSelect;
export type EnhancedVRSection = typeof enhancedVRSections.$inferSelect;
export type EnhancedVRProductAssociation = typeof enhancedVRProductAssociations.$inferSelect;
export type DefectCodeMapping = typeof defectCodeMappings.$inferSelect;
export type ApplicationParsingRule = typeof applicationParsingRules.$inferSelect;

export type InsertEnhancedVRDocument = z.infer<typeof insertEnhancedVRDocumentSchema>;
export type InsertEnhancedVRSection = z.infer<typeof insertEnhancedVRSectionSchema>;
export type InsertEnhancedVRProductAssociation = z.infer<typeof insertEnhancedVRProductAssociationSchema>;
export type InsertDefectCodeMapping = z.infer<typeof insertDefectCodeMappingSchema>;
export type InsertApplicationParsingRule = z.infer<typeof insertApplicationParsingRuleSchema>;

// Enhanced filter types
export interface EnhancedVRFilter {
  vrNumbers?: string[];
  defectCategories?: string[];
  severityLevels?: number[];
  scrapCodes?: string[];
  pageNumbers?: number[];
  hasImages?: boolean;
  matchTypes?: string[];
  confidenceLevels?: number[];
}

export interface ProductMatchingConfig {
  enableDirectSAMatching: boolean;
  enableCategoryMatching: boolean;
  enableCharacteristicMatching: boolean;
  minimumConfidenceLevel: number;
  maximumAssociationsPerSection: number;
}