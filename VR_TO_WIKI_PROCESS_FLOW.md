# VR-2261 to VRWiki Process Flow Documentation

## Current Data Extraction Process

### Step 1: VR Word Document Analysis
- **Input**: VR-2261.docx (Contains 58+ defect sections)
- **Structure**: Each defect section contains:
  - Scrap Tracking Code (e.g., 510, 406, N/A)
  - Issue Description
  - Standard/Specification
  - Minimum Acceptable Criteria (with TAPPI measurements)
  - Example Images (ACCEPT/REJECT categories)

### Step 2: Python Extraction Scripts
- **contextual_vr_mapper.py**: Analyzes full document context
- **enhanced_vr_mapper.py**: Context-aware image categorization
- **vr_image_mapper.py**: Maps defect codes to images
- **simple_parser.py**: Basic text extraction

### Step 3: Generated JSON Files
- **defect_code_images.json**: Images organized by scrap codes
- **enhanced_defect_images.json**: Context-enhanced extraction
- **contextual_defect_images.json**: Full contextual mapping
- **vr_defect_images.json**: Basic image mapping

### Step 4: Data Integration (storage.ts)
- Loads extracted JSON data
- Maps images to VR sections
- Categorizes images (ACCEPT/REJECT)
- Handles scrap code grouping

### Step 5: Frontend Display
- Sidebar organizes defects by scrap codes
- DefectPage displays images and criteria
- Search functionality across all defects

## Identified Issues

### Critical Data Loss Points:
1. **N/A Scrap Code Defects**: Not properly extracted or mapped
2. **Minimum Acceptable Criteria**: TAPPI measurements not preserved
3. **Image-Text Context**: Images not properly linked to criteria
4. **Defect Categorization**: Some images lack proper ACCEPT/REJECT classification

### Missing VR Document Elements:
- Detailed TAPPI chart measurements
- Part number specifications
- Distance measurements (e.g., "8-9.5 cm")
- Inspection procedures
- Standard references

## Required Fixes

### 1. Enhanced N/A Defect Extraction
- Identify defects without scrap codes
- Map to descriptive section titles
- Preserve all content including measurements

### 2. Complete "Minimum Acceptable" Preservation
- Extract TAPPI chart data
- Preserve measurement tables
- Maintain inspection criteria

### 3. Improved Image-Context Mapping
- Link images directly to specific criteria
- Preserve spatial relationships in document
- Maintain ACCEPT/REJECT categorization

### 4. Comprehensive Data Validation
- Ensure all 58+ defects are captured
- Verify image counts match VR document
- Validate criteria completeness