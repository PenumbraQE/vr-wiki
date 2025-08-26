# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm run start

# Type checking
npm run check

# Database migrations
npm run db:push
```

## Architecture Overview

### Tech Stack
- **Frontend**: React 18 + TypeScript + Vite + TanStack Query + Wouter routing
- **Backend**: Express.js + TypeScript + Drizzle ORM
- **Database**: PostgreSQL (via Neon serverless)
- **UI Components**: Radix UI primitives + Tailwind CSS + shadcn/ui components
- **Data Processing**: Python scripts for document extraction (python-docx, pandas, pillow)

### Project Structure

```
/client                 # React frontend application
  /src/components      # Reusable UI components (shadcn/ui based)
  /src/pages          # Page components (Home, EnhancedDefectsPage)
  /src/hooks          # Custom React hooks
  /src/lib            # Utilities (queryClient, storage, search)

/server                # Express backend
  /extraction         # VR document parsing (TypeScript & Python)
  /routes-*.ts       # API route handlers
  /db.ts             # Database connection setup
  index.ts           # Server entry point

/shared               # Shared types and schemas
  schema.ts          # Drizzle ORM database schema
  enhanced-vr-schema.ts # Enhanced VR data types

/attached_assets     # VR documents and images for processing
```

### Key Application Context

This is a **VRAtlas** system for managing Visual Reject (VR) documentation and defect analysis. The application:

1. **Processes VR Documents**: Extracts defect information from Word documents containing quality control standards
2. **Manages Product Defects**: Tracks defect codes, scrap codes, severity levels, and acceptance criteria
3. **Image Categorization**: Associates and categorizes defect images (ACCEPT/REJECT) with specific defect sections
4. **Product Matching**: Uses fuzzy matching to associate defects with products from a master product list

### Database Schema

Primary tables (via Drizzle ORM):
- `enhancedVRDocuments`: VR document metadata
- `enhancedVRSections`: Individual defect sections with parsed applications
- `enhancedVRProductAssociations`: Links defects to specific products
- `enhancedProductMaster`: Master product catalog

### API Routes Pattern

All API routes follow `/api/` prefix:
- `/api/vr/*` - VR document and section endpoints
- `/api/products/*` - Product management endpoints
- `/api/load-vr-data/*` - Data loading and processing endpoints

### Environment Requirements

Required environment variable:
- `DATABASE_URL` - PostgreSQL connection string

### Data Processing Flow

1. **Document Extraction**: Python scripts in `/server/extraction/` parse VR Word documents
2. **JSON Generation**: Extracted data saved as JSON files
3. **Database Loading**: TypeScript loaders import JSON into PostgreSQL
4. **API Serving**: Express routes serve processed data to React frontend
5. **UI Display**: React components render defect information with image galleries

### Development Notes

- Path aliases configured: `@/` → `./client/src/`, `@shared/` → `./shared/`
- Vite handles both frontend dev server and backend integration
- No test framework currently configured
- Uses TypeScript strict mode with ESNext modules