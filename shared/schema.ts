import { pgTable, text, serial, integer, boolean, jsonb, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enhanced VR Tables - New clean implementation
export const enhancedVRDocuments = pgTable("enhanced_vr_documents", {
  id: serial("id").primaryKey(),
  vrNumber: text("vr_number").notNull(),
  revision: text("revision").notNull(),
  title: text("title").notNull(),
  documentType: text("document_type").notNull(),
  scope: text("scope"),
  createdAt: text("created_at").notNull(),
});

export const enhancedVRSections = pgTable("enhanced_vr_sections", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull(),
  sectionId: text("section_id").notNull().unique(),
  defectCode: text("defect_code"),
  scrapCode: text("scrap_code"),
  pageNumber: integer("page_number").notNull(),
  title: text("title").notNull(),
  defectCategory: text("defect_category").notNull(),
  severityLevel: integer("severity_level").notNull(),
  rawApplication: text("raw_application").notNull(),
  parsedApplications: jsonb("parsed_applications").$type<Array<{
    type: 'specific_product' | 'product_category' | 'characteristic_match' | 'exclusion';
    value: string;
    normalized: string;
    confidence: number;
  }>>(),
  issue: text("issue").notNull(),
  standard: text("standard").notNull(),
  minimumAcceptable: text("minimum_acceptable"),
  rationale: text("rationale").notNull(),
  referenceImages: jsonb("reference_images").$type<Array<{
    src: string;
    alt: string;
    label: string;
    type: string;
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
  difficultyRank: integer("difficulty_rank"),
  extractionConfidence: integer("extraction_confidence").default(100),
  lastUpdated: text("last_updated").notNull(),
}, (table) => ({
  defectCodeIdx: index("idx_enhanced_defect_code").on(table.defectCode),
  scrapCodeIdx: index("idx_enhanced_scrap_code").on(table.scrapCode),
  categoryIdx: index("idx_enhanced_category").on(table.defectCategory),
  pageIdx: index("idx_enhanced_page").on(table.pageNumber),
}));

// Product Master List table
export const productMaster = pgTable("product_master", {
  id: serial("id").primaryKey(),
  documentNumber: text("document_number").notNull().unique(),
  productDescription: text("product_description").notNull(),
  productType: text("product_type").notNull(),
  productSubType: text("product_sub_type").notNull(),
  hypotubeProduct: boolean("hypotube_product").notNull(),
  hubbed: boolean("hubbed").notNull(),
  hubType: text("hub_type"),
  coated: boolean("coated").notNull(),
  coatingApplication: text("coating_application"),
  dilator: boolean("dilator").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => ({
  documentNumberIdx: index("idx_document_number").on(table.documentNumber),
  productTypeIdx: index("idx_product_type").on(table.productType),
  hubbedIdx: index("idx_hubbed").on(table.hubbed),
  coatedIdx: index("idx_coated").on(table.coated),
}));

export const enhancedVRProductAssociations = pgTable("enhanced_vr_product_associations", {
  id: serial("id").primaryKey(),
  vrSectionId: integer("vr_section_id").notNull().references(() => enhancedVRSections.id),
  productId: integer("product_id").notNull().references(() => productMaster.id),
  matchType: text("match_type").notNull(),
  matchValue: text("match_value"),
  relevanceScore: integer("relevance_score").notNull().default(100),
  confidenceLevel: integer("confidence_level").notNull().default(100),
  reasoning: text("reasoning"),
  notes: text("notes"),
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

// Enhanced VR Relations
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

export const productMasterRelations = relations(productMaster, ({ many }) => ({
  productAssociations: many(enhancedVRProductAssociations),
}));

export const enhancedVRProductAssociationsRelations = relations(enhancedVRProductAssociations, ({ one }) => ({
  vrSection: one(enhancedVRSections, {
    fields: [enhancedVRProductAssociations.vrSectionId],
    references: [enhancedVRSections.id],
  }),
  product: one(productMaster, {
    fields: [enhancedVRProductAssociations.productId],
    references: [productMaster.id],
  }),
}));

// Enhanced Insert schemas
export const insertEnhancedVRDocumentSchema = createInsertSchema(enhancedVRDocuments).omit({
  id: true,
});

export const insertEnhancedVRSectionSchema = createInsertSchema(enhancedVRSections).omit({
  id: true,
});

export const insertEnhancedVRProductAssociationSchema = createInsertSchema(enhancedVRProductAssociations).omit({
  id: true,
});

export const insertProductMasterSchema = createInsertSchema(productMaster).omit({
  id: true,
});

// Enhanced Types
export type EnhancedVRDocument = typeof enhancedVRDocuments.$inferSelect;
export type EnhancedVRSection = typeof enhancedVRSections.$inferSelect;
export type EnhancedVRProductAssociation = typeof enhancedVRProductAssociations.$inferSelect;
export type ProductMaster = typeof productMaster.$inferSelect;

export type InsertEnhancedVRDocument = z.infer<typeof insertEnhancedVRDocumentSchema>;
export type InsertEnhancedVRSection = z.infer<typeof insertEnhancedVRSectionSchema>;
export type InsertEnhancedVRProductAssociation = z.infer<typeof insertEnhancedVRProductAssociationSchema>;
export type InsertProductMaster = z.infer<typeof insertProductMasterSchema>;

// VR Document metadata
export const vrDocuments = pgTable("vr_documents", {
  id: serial("id").primaryKey(),
  vrNumber: text("vr_number").notNull(),
  revision: text("revision").notNull(),
  title: text("title").notNull(),
  purpose: text("purpose"),
  scope: text("scope"),
  definitions: jsonb("definitions").$type<Array<{ term: string; definition: string }>>(),
  uploadedAt: text("uploaded_at").notNull(),
});

// VR Sections (defects)
export const vrSections = pgTable("vr_sections", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull(),
  sectionId: text("section_id").notNull(), // e.g., "rough_transition_201"
  title: text("title").notNull(),
  scrapCode: text("scrap_code"),
  defectCategory: text("defect_category"), // e.g., "structural_damage", "coating_defects", etc.
  application: text("application").notNull(),
  page: integer("page"),
  difficultyRank: integer("difficulty_rank"),
  acceptImages: jsonb("accept_images").$type<Array<{ label: string; src: string; alt: string }>>(),
  rejectImages: jsonb("reject_images").$type<Array<{ label: string; src: string; alt: string }>>(),
  issue: text("issue"),
  standard: text("standard"),
  minimumAcceptable: text("minimum_acceptable"),
  rationale: text("rationale"),
});

// Feedback from inspectors
export const feedback = pgTable("feedback", {
  id: serial("id").primaryKey(),
  sectionId: text("section_id").notNull(),
  author: text("author").notNull(),
  content: text("content").notNull(),
  priority: text("priority").notNull(), // 'low', 'medium', 'high'
  photoBase64: text("photo_base64"),
  status: text("status").notNull().default("pending"), // 'pending', 'approved', 'rejected'
  createdAt: text("created_at").notNull(),
  reviewedAt: text("reviewed_at"),
  reviewedBy: text("reviewed_by"),
});

// Changelog entries
export const changelog = pgTable("changelog", {
  id: serial("id").primaryKey(),
  documentId: integer("document_id").notNull(),
  fromRevision: text("from_revision").notNull(),
  toRevision: text("to_revision").notNull(),
  changeType: text("change_type").notNull(), // 'minor', 'major', 'draft'
  description: text("description").notNull(),
  changedAt: text("changed_at").notNull(),
  changedBy: text("changed_by").notNull(),
});

// Product Master List - Core product information
export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  documentNumber: text("document_number").notNull().unique(),
  productDescription: text("product_description").notNull(),
  productType: text("product_type").notNull(),
  productSubType: text("product_sub_type"),
  hypotubeProduct: boolean("hypotube_product").notNull(),
  hubbed: boolean("hubbed").notNull(),
  hubType: text("hub_type"),
  coated: boolean("coated").notNull(),
  coatingApplication: text("coating_application"),
  dilator: boolean("dilator").notNull(),
  createdAt: text("created_at").notNull(),
}, (table) => ({
  productTypeIdx: index("idx_products_type").on(table.productType),
  productSubTypeIdx: index("idx_products_sub_type").on(table.productSubType),
  hypotubeIdx: index("idx_products_hypotube").on(table.hypotubeProduct),
  coatedIdx: index("idx_products_coated").on(table.coated),
}));

// VR-Product associations - Links VR sections to specific products based on applicability
export const vrProductAssociations = pgTable("vr_product_associations", {
  id: serial("id").primaryKey(),
  vrSectionId: integer("vr_section_id").notNull().references(() => vrSections.id),
  productId: integer("product_id").notNull().references(() => products.id),
  relevanceScore: integer("relevance_score").default(100), // 1-100 relevance rating
  associationType: text("association_type").notNull(), // 'direct', 'category', 'inferred'
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
}, (table) => ({
  vrSectionIdx: index("idx_vr_product_section").on(table.vrSectionId),
  productIdx: index("idx_vr_product_product").on(table.productId),
  relevanceIdx: index("idx_vr_product_relevance").on(table.relevanceScore),
}));

// Enhanced defect categorization taxonomy
export const defectCategories = pgTable("defect_categories", {
  id: serial("id").primaryKey(),
  categoryCode: text("category_code").notNull().unique(), // e.g., "COATING", "STRUCTURAL", "ASSEMBLY"
  categoryName: text("category_name").notNull(),
  parentCategoryId: integer("parent_category_id"), // For hierarchical categories
  description: text("description"),
  severityLevel: integer("severity_level").notNull(), // 1=Minor, 2=Major, 3=Critical
  productTypeApplicability: jsonb("product_type_applicability").$type<string[]>(), // Which product types this applies to
  createdAt: text("created_at").notNull(),
});

// Quality control inspection history
export const inspectionResults = pgTable("inspection_results", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull(),
  vrSectionId: text("vr_section_id"), // Which defect was being inspected for
  inspectorId: text("inspector_id").notNull(),
  lotNumber: text("lot_number"),
  serialNumber: text("serial_number"),
  inspectionDate: text("inspection_date").notNull(),
  result: text("result").notNull(), // 'accept', 'reject', 'rework'
  defectsFound: jsonb("defects_found").$type<string[]>(), // Array of defect section IDs found
  notes: text("notes"),
  imageReferences: jsonb("image_references").$type<string[]>(), // References to inspection images
}, (table) => ({
  productIdx: index("idx_inspection_product").on(table.productId),
  resultIdx: index("idx_inspection_result").on(table.result),
  dateIdx: index("idx_inspection_date").on(table.inspectionDate),
  inspectorIdx: index("idx_inspection_inspector").on(table.inspectorId),
}));

// Relations
export const productsRelations = relations(products, ({ many }) => ({
  vrAssociations: many(vrProductAssociations),
  inspectionResults: many(inspectionResults),
}));

export const vrSectionsRelations = relations(vrSections, ({ one, many }) => ({
  document: one(vrDocuments, {
    fields: [vrSections.documentId],
    references: [vrDocuments.id],
  }),
  feedback: many(feedback),
  productAssociations: many(vrProductAssociations),
  inspectionResults: many(inspectionResults),
}));

export const vrProductAssociationsRelations = relations(vrProductAssociations, ({ one }) => ({
  product: one(products, {
    fields: [vrProductAssociations.productId],
    references: [products.id],
  }),
  vrSection: one(vrSections, {
    fields: [vrProductAssociations.vrSectionId],
    references: [vrSections.id],
  }),
}));

export const defectCategoriesRelations = relations(defectCategories, ({ one, many }) => ({
  parentCategory: one(defectCategories, {
    fields: [defectCategories.parentCategoryId],
    references: [defectCategories.id],
  }),
  childCategories: many(defectCategories),
}));

export const inspectionResultsRelations = relations(inspectionResults, ({ one }) => ({
  product: one(products, {
    fields: [inspectionResults.productId],
    references: [products.id],
  }),
}));

// Insert schemas
export const insertVRDocumentSchema = createInsertSchema(vrDocuments).omit({
  id: true,
});

export const insertVRSectionSchema = createInsertSchema(vrSections).omit({
  id: true,
});

export const insertFeedbackSchema = createInsertSchema(feedback).omit({
  id: true,
  createdAt: true,
  reviewedAt: true,
});

export const insertChangelogSchema = createInsertSchema(changelog).omit({
  id: true,
  changedAt: true,
});

export const insertProductSchema = createInsertSchema(products).omit({
  id: true,
  createdAt: true,
});

export const insertVRProductAssociationSchema = createInsertSchema(vrProductAssociations).omit({
  id: true,
  createdAt: true,
});

export const insertDefectCategorySchema = createInsertSchema(defectCategories).omit({
  id: true,
  createdAt: true,
});

export const insertInspectionResultSchema = createInsertSchema(inspectionResults).omit({
  id: true,
});

// Types
export type VRDocument = typeof vrDocuments.$inferSelect;
export type VRSection = typeof vrSections.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Feedback = typeof feedback.$inferSelect;
export type Changelog = typeof changelog.$inferSelect;
export type VRProductAssociation = typeof vrProductAssociations.$inferSelect;
export type DefectCategory = typeof defectCategories.$inferSelect;
export type InspectionResult = typeof inspectionResults.$inferSelect;

export type InsertVRDocument = z.infer<typeof insertVRDocumentSchema>;
export type InsertVRSection = z.infer<typeof insertVRSectionSchema>;
export type InsertFeedback = z.infer<typeof insertFeedbackSchema>;
export type InsertChangelog = z.infer<typeof insertChangelogSchema>;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type InsertVRProductAssociation = z.infer<typeof insertVRProductAssociationSchema>;
export type InsertDefectCategory = z.infer<typeof insertDefectCategorySchema>;
export type InsertInspectionResult = z.infer<typeof insertInspectionResultSchema>;

// Role types
export type UserRole = 'inspector' | 'engineer' | 'admin';

// Filter and search types
export interface ProductFilter {
  productTypes?: string[];
  productSubTypes?: string[];
  hypotubeProduct?: boolean;
  hubbed?: boolean;
  hubTypes?: string[];
  coated?: boolean;
  coatingApplications?: string[];
  dilator?: boolean;
}

export interface DefectFilter {
  scrapCodes?: string[];
  defectCategories?: string[];
  severityLevels?: number[];
  applicationFilters?: string[];
}

export interface QualityControlMetrics {
  totalInspections: number;
  acceptanceRate: number;
  rejectionRate: number;
  reworkRate: number;
  topDefectCategories: Array<{ category: string; count: number; percentage: number }>;
  productTypeMetrics: Array<{ productType: string; metrics: QualityMetrics }>;
}

export interface QualityMetrics {
  inspectionCount: number;
  acceptRate: number;
  rejectRate: number;
  reworkRate: number;
}

// Enhanced UI State types
export interface VRWikiState {
  currentDocument: VRDocument | null;
  sections: VRSection[];
  currentSection: VRSection | null;
  feedback: Feedback[];
  changelog: Changelog[];
  products: Product[];
  filteredProducts: Product[];
  inspectionResults: InspectionResult[];
  qualityMetrics: QualityControlMetrics | null;
  userRole: UserRole;
  searchQuery: string;
  productFilters: ProductFilter;
  defectFilters: DefectFilter;
  isLoading: boolean;
}
