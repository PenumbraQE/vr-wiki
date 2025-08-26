#!/usr/bin/env python3
"""
Unified VR Document Extractor for VR-2262 and VR-29053
Accurately extracts defect information and images from tabular VR documents
Maintains 1:1 mapping with original document structure
"""

import json
import base64
import re
import sys
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from docx import Document
import zipfile


class UnifiedVRExtractor:
    """Unified extractor for VR documents with consistent tabular structure"""
    
    def __init__(self, doc_path: str, vr_number: str, revision: str):
        self.doc_path = doc_path
        self.vr_number = vr_number
        self.revision = revision
        self.doc = Document(doc_path)
        self.toc_data = []
        self.sections = []
        self.image_relationships = {}
        self.processing_log = []
        
    def extract(self) -> Dict[str, Any]:
        """Main extraction method"""
        try:
            # Step 1: Extract image relationships from document
            self._extract_image_relationships()
            
            # Step 2: Parse Table of Contents (always first table)
            self._parse_toc()
            
            # Step 3: Extract each defect section from its corresponding table
            self._extract_defect_sections()
            
            # Step 4: Build final output
            return self._build_output()
            
        except Exception as e:
            self.log(f"Extraction error: {str(e)}")
            import traceback
            traceback.print_exc()
            return {"error": str(e), "sections": []}
    
    def _extract_image_relationships(self):
        """Extract image relationships from document package"""
        try:
            with zipfile.ZipFile(self.doc_path, 'r') as docx_zip:
                # Read relationships file
                rels_path = 'word/_rels/document.xml.rels'
                if rels_path in docx_zip.namelist():
                    rels_content = docx_zip.read(rels_path).decode('utf-8')
                    
                    # Extract all image relationships
                    rel_pattern = r'<Relationship[^>]+Id="([^"]+)"[^>]+Type="[^"]*image[^"]*"[^>]+Target="([^"]+)"'
                    matches = re.findall(rel_pattern, rels_content)
                    
                    for rel_id, target in matches:
                        # Normalize path
                        if not target.startswith('/'):
                            target = 'word/' + target
                        self.image_relationships[rel_id] = target
                        
            self.log(f"Found {len(self.image_relationships)} image relationships")
            
        except Exception as e:
            self.log(f"Error extracting image relationships: {e}")
    
    def _parse_toc(self):
        """Parse Table of Contents to get defect mappings"""
        if not self.doc.tables:
            self.log("No tables found in document")
            return
            
        toc_table = self.doc.tables[0]
        self.log(f"Parsing TOC with {len(toc_table.rows)} rows")
        
        # Parse each TOC row (skip header)
        for row_idx, row in enumerate(toc_table.rows):
            if row_idx == 0:  # Skip header row
                continue
                
            cells = [cell.text.strip() for cell in row.cells]
            
            if len(cells) >= 3:
                title = cells[0]
                scrap_code = cells[1] if cells[1] and cells[1] != 'N/A' else None
                page = cells[2]
                
                # Store TOC entry with table index mapping
                self.toc_data.append({
                    'table_index': row_idx,  # Maps to content table index
                    'title': title,
                    'scrap_code': scrap_code,
                    'page': page
                })
                
        self.log(f"Parsed {len(self.toc_data)} TOC entries")
    
    def _extract_defect_sections(self):
        """Extract each defect section from its corresponding table"""
        
        # Process each content table (skip TOC at index 0)
        for toc_idx, toc_entry in enumerate(self.toc_data):
            table_idx = toc_idx + 1  # Content tables start at index 1
            
            if table_idx >= len(self.doc.tables):
                self.log(f"Warning: No table found for TOC entry {toc_idx}: {toc_entry['title']}")
                continue
                
            table = self.doc.tables[table_idx]
            section = self._extract_section_from_table(table, toc_entry)
            
            if section:
                self.sections.append(section)
                self.log(f"Extracted section: {section['title']} with {len(section['images'])} images")
    
    def _extract_section_from_table(self, table, toc_entry: Dict) -> Optional[Dict]:
        """Extract a single defect section from its table"""
        
        section = {
            'sectionId': self._generate_section_id(toc_entry),
            'title': toc_entry['title'],
            'scrap_code': toc_entry['scrap_code'],
            'page': toc_entry['page'],
            'issue': '',
            'standard': '',
            'minimum_acceptable': '',
            'rationale': '',
            'application': '',
            'exception': '',
            'images': []
        }
        
        # Get column headers to identify ACCEPT/REJECT columns
        headers = []
        if len(table.rows) > 0:
            headers = [cell.text.strip().upper() for cell in table.rows[0].cells]
        
        # Track which columns contain which image types
        accept_cols = [i for i, h in enumerate(headers) if 'ACCEPT' in h]
        reject_cols = [i for i, h in enumerate(headers) if 'REJECT' in h]
        reference_cols = [i for i, h in enumerate(headers) if 'REFERENCE' in h]
        
        # Process each row to extract content and images
        current_field = None
        
        for row_idx, row in enumerate(table.rows):
            if row_idx == 0:  # Skip header
                continue
                
            # Check first two columns for field identifiers and content
            for col_idx in range(min(2, len(row.cells))):
                cell_text = row.cells[col_idx].text.strip()
                
                # Identify field type
                if self._is_field_label(cell_text):
                    current_field = self._normalize_field_name(cell_text)
                elif cell_text and current_field:
                    # Append content to current field
                    if section[current_field]:
                        section[current_field] += ' ' + cell_text
                    else:
                        section[current_field] = cell_text
            
            # Extract images from all cells in this row
            for col_idx, cell in enumerate(row.cells):
                images = self._extract_images_from_cell(cell)
                
                for img in images:
                    # Determine category based on column
                    if col_idx in accept_cols:
                        img['category'] = 'ACCEPT'
                    elif col_idx in reject_cols:
                        img['category'] = 'REJECT'
                    elif col_idx in reference_cols:
                        img['category'] = 'REFERENCE'
                    else:
                        img['category'] = 'UNKNOWN'
                    
                    img['row'] = row_idx
                    img['column'] = col_idx
                    img['scrap_code'] = toc_entry['scrap_code']
                    section['images'].append(img)
        
        return section
    
    def _extract_images_from_cell(self, cell) -> List[Dict]:
        """Extract all images from a table cell"""
        images = []
        
        try:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    # Check for embedded images
                    if 'r:embed' in run.element.xml:
                        embed_ids = re.findall(r'r:embed="([^"]+)"', run.element.xml)
                        
                        for embed_id in embed_ids:
                            if embed_id in self.image_relationships:
                                image_path = self.image_relationships[embed_id]
                                image_data = self._extract_image_data(image_path)
                                
                                if image_data:
                                    images.append(image_data)
                                    
        except Exception as e:
            self.log(f"Error extracting images from cell: {e}")
            
        return images
    
    def _extract_image_data(self, image_path: str) -> Optional[Dict]:
        """Extract and encode image data from document package"""
        try:
            with zipfile.ZipFile(self.doc_path, 'r') as docx_zip:
                if image_path in docx_zip.namelist():
                    image_bytes = docx_zip.read(image_path)
                    
                    # Determine image format
                    if image_path.lower().endswith('.png'):
                        image_format = 'png'
                    elif image_path.lower().endswith(('.jpg', '.jpeg')):
                        image_format = 'jpeg'
                    elif image_path.lower().endswith('.gif'):
                        image_format = 'gif'
                    else:
                        # Try to detect from content
                        if image_bytes.startswith(b'\x89PNG'):
                            image_format = 'png'
                        elif image_bytes.startswith(b'\xff\xd8'):
                            image_format = 'jpeg'
                        else:
                            image_format = 'png'  # Default
                    
                    # Encode to base64
                    image_base64 = base64.b64encode(image_bytes).decode('utf-8')
                    
                    return {
                        'src': f"data:image/{image_format};base64,{image_base64}",
                        'filename': Path(image_path).name,
                        'format': image_format,
                        'size': len(image_bytes)
                    }
                    
        except Exception as e:
            self.log(f"Error extracting image {image_path}: {e}")
            
        return None
    
    def _is_field_label(self, text: str) -> bool:
        """Check if text is a field label"""
        field_labels = [
            'Issue', 'Standard', 'Minimum Acceptable', 'Minimum',
            'Rationale', 'Application', 'Exception', 'Note',
            'Scrap Tracking Code'
        ]
        
        # Check for exact matches (case-insensitive)
        text_lower = text.lower()
        for label in field_labels:
            if label.lower() in text_lower and len(text) < 50:
                return True
                
        return False
    
    def _normalize_field_name(self, text: str) -> str:
        """Normalize field label to internal field name"""
        text_lower = text.lower()
        
        if 'issue' in text_lower:
            return 'issue'
        elif 'standard' in text_lower:
            return 'standard'
        elif 'minimum' in text_lower:
            return 'minimum_acceptable'
        elif 'rationale' in text_lower:
            return 'rationale'
        elif 'application' in text_lower:
            return 'application'
        elif 'exception' in text_lower:
            return 'exception'
        else:
            return 'notes'
    
    def _generate_section_id(self, toc_entry: Dict) -> str:
        """Generate unique section ID"""
        title_slug = re.sub(r'[^a-z0-9]+', '_', toc_entry['title'].lower())
        
        if toc_entry['scrap_code']:
            return f"{self.vr_number}_{toc_entry['scrap_code']}_{title_slug}"
        else:
            return f"{self.vr_number}_NA_{title_slug}"
    
    def _build_output(self) -> Dict[str, Any]:
        """Build final output structure"""
        
        # Calculate statistics
        total_images = sum(len(s['images']) for s in self.sections)
        
        # Group images by category
        category_counts = {'ACCEPT': 0, 'REJECT': 0, 'REFERENCE': 0, 'UNKNOWN': 0}
        for section in self.sections:
            for img in section['images']:
                category = img.get('category', 'UNKNOWN')
                category_counts[category] += 1
        
        return {
            'vr_number': self.vr_number,
            'revision': self.revision,
            'title': f"VR-{self.vr_number} Visual Reference Standards",
            'sections': self.sections,
            'extraction_date': str(Path(self.doc_path).stat().st_mtime),
            'total_sections': len(self.sections),
            'total_images': total_images,
            'image_categories': category_counts,
            'processing_log': self.processing_log
        }
    
    def log(self, message: str):
        """Log processing message"""
        print(f"[{self.vr_number}] {message}")
        self.processing_log.append(message)


def extract_vr_document(doc_path: str, vr_number: str, revision: str, output_path: str):
    """Extract VR document and save to JSON"""
    
    print(f"\nExtracting VR-{vr_number} ({revision}) from {doc_path}")
    
    # Check if file exists
    if not Path(doc_path).exists():
        print(f"Error: File not found: {doc_path}")
        return False
    
    # Create extractor and run extraction
    extractor = UnifiedVRExtractor(doc_path, vr_number, revision)
    result = extractor.extract()
    
    # Save to JSON
    with open(output_path, 'w') as f:
        json.dump(result, f, indent=2)
    
    print(f"Extraction complete: {result['total_sections']} sections, {result['total_images']} images")
    print(f"Image categories: {result['image_categories']}")
    print(f"Saved to: {output_path}")
    
    return True


def main():
    """Main entry point"""
    
    # Extract VR-2262
    extract_vr_document(
        doc_path='attached_assets/2262.AE_AF Redline_1753984300170.docx',
        vr_number='2262',
        revision='AE/AF',
        output_path='server/extraction/unified_vr_2262_extraction.json'
    )
    
    # Extract VR-29053
    extract_vr_document(
        doc_path='attached_assets/29053.A_B Redline_1753984300171.docx',
        vr_number='29053',
        revision='A/B',
        output_path='server/extraction/unified_vr_29053_extraction.json'
    )


if __name__ == "__main__":
    main()