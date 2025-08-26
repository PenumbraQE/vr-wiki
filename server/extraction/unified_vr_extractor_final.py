#!/usr/bin/env python3
"""
Final Unified VR Document Extractor for VR-2262 and VR-29053
Uses column header analysis and spatial proximity for accurate image categorization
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


class FinalVRExtractor:
    """Final unified extractor with improved categorization logic"""
    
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
            
            # Step 3: Process each table with improved logic
            self._process_all_tables()
            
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
                rels_path = 'word/_rels/document.xml.rels'
                if rels_path in docx_zip.namelist():
                    rels_content = docx_zip.read(rels_path).decode('utf-8')
                    
                    rel_pattern = r'<Relationship[^>]+Id="([^"]+)"[^>]+Type="[^"]*image[^"]*"[^>]+Target="([^"]+)"'
                    matches = re.findall(rel_pattern, rels_content)
                    
                    for rel_id, target in matches:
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
        
        for row_idx, row in enumerate(toc_table.rows):
            if row_idx == 0:  # Skip header row
                continue
                
            cells = [cell.text.strip() for cell in row.cells]
            
            if len(cells) >= 3:
                title = cells[0]
                scrap_code = cells[1] if cells[1] and cells[1] != 'N/A' else None
                page = cells[2]
                
                self.toc_data.append({
                    'index': len(self.toc_data),
                    'title': title,
                    'scrap_code': scrap_code,
                    'page': page
                })
                
        self.log(f"Parsed {len(self.toc_data)} TOC entries")
    
    def _process_all_tables(self):
        """Process all content tables with improved logic"""
        
        # Map defects to tables based on VR number
        if self.vr_number == '2262':
            # VR-2262: Multiple defects can be in same table
            self._process_vr2262_tables()
        elif self.vr_number == '29053':
            # VR-29053: Similar structure but different column patterns
            self._process_vr29053_tables()
        else:
            # Default processing
            self._process_default_tables()
    
    def _process_vr2262_tables(self):
        """Process VR-2262 specific table structure"""
        
        # VR-2262 has complex multi-defect tables
        # Based on debugging, images are mainly in columns 3 and 4
        # Column 3 tends to be ACCEPT, Column 4 tends to be REJECT for some tables
        
        toc_idx = 0
        
        for table_idx in range(1, len(self.doc.tables)):
            if toc_idx >= len(self.toc_data):
                break
                
            table = self.doc.tables[table_idx]
            
            # Determine how many defects are in this table
            defects_in_table = self._count_defects_in_table(table)
            
            for defect_num in range(defects_in_table):
                if toc_idx >= len(self.toc_data):
                    break
                    
                toc_entry = self.toc_data[toc_idx]
                section = self._extract_section(table, toc_entry, defect_num)
                
                if section:
                    self.sections.append(section)
                    self.log(f"Extracted: {section['title']} with {len(section['images'])} images")
                    toc_idx += 1
    
    def _process_vr29053_tables(self):
        """Process VR-29053 specific table structure"""
        
        # VR-29053 has similar multi-defect structure to VR-2262
        # Column 4 is often REJECT, Column 2 is often REFERENCE
        
        toc_idx = 0
        
        for table_idx in range(1, len(self.doc.tables)):
            if toc_idx >= len(self.toc_data):
                break
                
            table = self.doc.tables[table_idx]
            
            # Count defects in this table
            defect_count = self._count_defects_in_table(table)
            
            # Extract each defect from this table
            for defect_num in range(defect_count):
                if toc_idx >= len(self.toc_data):
                    break
                    
                toc_entry = self.toc_data[toc_idx]
                section = self._extract_section(table, toc_entry, defect_num)
                
                if section:
                    self.sections.append(section)
                    self.log(f"Extracted: {section['title']} with {len(section['images'])} images")
                toc_idx += 1
    
    def _extract_section(self, table, toc_entry: Dict, defect_offset: int) -> Optional[Dict]:
        """Unified extraction method for both VR-2262 and VR-29053"""
        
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
            'images': []
        }
        
        # Calculate row range for this defect based on consistent pattern
        rows_per_defect = (len(table.rows) - 1) // max(1, self._count_defects_in_table(table))
        start_row = 1 + (defect_offset * rows_per_defect)
        end_row = min(start_row + rows_per_defect, len(table.rows))
        
        # Dynamically find content rows by analyzing row content patterns
        for row_idx in range(start_row, end_row):
            if row_idx >= len(table.rows):
                break
                
            row = table.rows[row_idx]
            
            # Analyze first two columns to identify content type
            first_col = row.cells[0].text.strip() if len(row.cells) > 0 else ""
            second_col = row.cells[1].text.strip() if len(row.cells) > 1 else ""
            
            first_col_lower = first_col.lower()
            second_col_lower = second_col.lower()
            
            # Schema-based extraction using relative row positions from start
            relative_row = row_idx - start_row
            
            # Based on actual debugging:
            # Relative Row 0: Scrap Code | ISSUE CONTENT | ...
            # Relative Row 1: Empty | "Standard" label | ... 
            # Relative Row 2: Defect Title | STANDARD CONTENT | ...
            # Relative Row 3: "Application" | "Minimum" label | ...
            # Relative Row 4: Application Content | MINIMUM ACCEPTABLE CONTENT | ...
            # Relative Row 5: Empty | "Rationale" label | ...
            # Relative Row 6: Empty | RATIONALE CONTENT | ...
            
            if relative_row == 0 and not section['issue'] and len(second_col) > 10 and 'standard' not in second_col_lower:
                # Row 0: Issue content is in column 2
                section['issue'] = second_col
            elif relative_row == 2 and not section['standard'] and len(second_col) > 10 and 'minimum' not in second_col_lower:
                # Row 2: Standard content is in column 2 
                section['standard'] = second_col
            
            elif relative_row == 4 and not section['application'] and len(first_col) > 10:
                # Row 4: Application content is in column 1
                section['application'] = first_col
                # Minimum acceptable content is in column 2 of same row
                if not section['minimum_acceptable'] and len(second_col) > 10:
                    section['minimum_acceptable'] = second_col
            elif relative_row == 6 and not section['rationale'] and len(second_col) > 10:
                # Row 6: Rationale content is in column 2
                section['rationale'] = second_col
        
        # Get column headers to identify image categories
        headers = []
        if len(table.rows) > 0:
            headers = [cell.text.strip().upper() for cell in table.rows[0].cells]
        
        # Extract images from all rows in this section, but deduplicate by image content
        seen_images = set()  # Track image hashes to avoid duplicates
        
        for row_idx in range(start_row, end_row):
            if row_idx >= len(table.rows):
                break
                
            row = table.rows[row_idx]
            
            # Extract images from all columns (start from column 2 to skip text columns)
            for col_idx in range(2, len(row.cells)):
                cell = row.cells[col_idx]
                images = self._extract_images_from_cell(cell)
                
                for img in images:
                    # Create a hash of the image data to detect duplicates
                    img_src = img.get('src', '')
                    img_hash = hash(img_src)
                    
                    # Skip if we've already seen this exact image
                    if img_hash in seen_images:
                        continue
                    
                    seen_images.add(img_hash)
                    
                    # Get column header to determine category
                    header = ""
                    if col_idx < len(headers):
                        header = headers[col_idx]
                    
                    # Categorize based on column header
                    if 'REFERENCE' in header or 'REF' in header:
                        img['category'] = 'REFERENCE'
                    elif 'ACCEPT' in header and 'UNACCEPT' not in header:
                        img['category'] = 'ACCEPT' 
                    elif 'REJECT' in header or 'UNACCEPT' in header:
                        img['category'] = 'REJECT'
                    else:
                        # Fallback based on column position
                        if col_idx == 2:
                            img['category'] = 'REFERENCE'
                        elif col_idx == 3:
                            img['category'] = 'ACCEPT'
                        else:
                            img['category'] = 'REJECT'
                    
                    img['row'] = row_idx
                    img['column'] = col_idx
                    img['scrap_code'] = toc_entry['scrap_code']
                    section['images'].append(img)
        
        return section
    
    
    def _process_default_tables(self):
        """Default table processing for other VR documents"""
        
        for toc_idx, toc_entry in enumerate(self.toc_data):
            table_idx = toc_idx + 1
            
            if table_idx >= len(self.doc.tables):
                self.log(f"No table found for {toc_entry['title']}")
                continue
            
            table = self.doc.tables[table_idx]
            section = self._extract_default_section(table, toc_entry)
            
            if section:
                self.sections.append(section)
                self.log(f"Extracted: {section['title']} with {len(section['images'])} images")
    
    def _extract_default_section(self, table, toc_entry: Dict) -> Optional[Dict]:
        """Default section extraction"""
        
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
            'images': []
        }
        
        for row_idx, row in enumerate(table.rows):
            if row_idx == 0:
                continue
            
            for col_idx, cell in enumerate(row.cells):
                # Extract text
                cell_text = cell.text.strip()
                if cell_text and col_idx < 2 and len(cell_text) > 5:
                    field_type = self._identify_field_type(cell_text)
                    if field_type and field_type in section and not section[field_type]:
                        # Clean the field content - remove field label if present
                        clean_text = cell_text
                        if ':' in cell_text:
                            clean_text = cell_text.split(':', 1)[1].strip()
                        section[field_type] = clean_text
                
                # Extract images
                images = self._extract_images_from_cell(cell)
                for img in images:
                    img['category'] = 'UNKNOWN'
                    img['row'] = row_idx
                    img['column'] = col_idx
                    img['scrap_code'] = toc_entry['scrap_code']
                    section['images'].append(img)
        
        return section
    
    def _count_defects_in_table(self, table) -> int:
        """Count how many defects are in a single table"""
        
        # Look for "Scrap Tracking Code" occurrences
        count = 0
        for row in table.rows:
            if row.cells and 'Scrap Tracking Code' in row.cells[0].text:
                count += 1
        
        return max(1, count)
    
    def _identify_field_type(self, text: str) -> Optional[str]:
        """Identify field type from text with improved specificity"""
        text_lower = text.lower().strip()
        
        # Skip empty or very short text
        if len(text_lower) < 3:
            return None
            
        # Skip column headers - these should NOT be identified as field types
        if text_lower in ['issue', 'standard', 'minimum acceptable', 'rationale', 'application']:
            return None
            
        # Only identify if text contains actual content (colon indicates label: content format)
        if text_lower.startswith('issue:') and len(text.split(':', 1)) > 1 and len(text.split(':', 1)[1].strip()) > 0:
            return 'issue'
        elif text_lower.startswith('standard:') and len(text.split(':', 1)) > 1 and len(text.split(':', 1)[1].strip()) > 0:
            return 'standard'
        elif text_lower.startswith('minimum acceptable:') and len(text.split(':', 1)) > 1 and len(text.split(':', 1)[1].strip()) > 0:
            return 'minimum_acceptable'
        elif text_lower.startswith('rationale:') and len(text.split(':', 1)) > 1 and len(text.split(':', 1)[1].strip()) > 0:
            return 'rationale'
        elif text_lower.startswith('application:') and len(text.split(':', 1)) > 1 and len(text.split(':', 1)[1].strip()) > 0:
            return 'application'
        
        # Check for field patterns without colons but with substantial content
        elif 'minimum' in text_lower and 'accept' in text_lower and len(text) > 30:
            return 'minimum_acceptable'
        elif ('scrap tracking code' in text_lower or 'scrap code' in text_lower) and len(text) > 20:
            return 'application'
        elif text_lower.count('.') > 2 and len(text) > 50:  # Likely detailed content
            # Try to infer based on content characteristics
            if 'coating' in text_lower or 'surface' in text_lower:
                return 'issue'
            elif 'acceptable' in text_lower or 'standard' in text_lower:
                return 'standard'
            elif 'rationale' in text_lower or 'reason' in text_lower:
                return 'rationale'
        
        return None
    
    def _extract_images_from_cell(self, cell) -> List[Dict]:
        """Extract all images from a table cell"""
        images = []
        
        try:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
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
                        if image_bytes.startswith(b'\x89PNG'):
                            image_format = 'png'
                        elif image_bytes.startswith(b'\xff\xd8'):
                            image_format = 'jpeg'
                        else:
                            image_format = 'png'
                    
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
    
    def _generate_section_id(self, toc_entry: Dict) -> str:
        """Generate unique section ID"""
        title_slug = re.sub(r'[^a-z0-9]+', '_', toc_entry['title'].lower())
        
        if toc_entry['scrap_code']:
            return f"{self.vr_number}_{toc_entry['scrap_code']}_{title_slug}"
        else:
            return f"{self.vr_number}_NA_{title_slug}"
    
    def _build_output(self) -> Dict[str, Any]:
        """Build final output structure"""
        
        total_images = sum(len(s['images']) for s in self.sections)
        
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
    
    if not Path(doc_path).exists():
        print(f"Error: File not found: {doc_path}")
        return False
    
    extractor = FinalVRExtractor(doc_path, vr_number, revision)
    result = extractor.extract()
    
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
        output_path='server/extraction/final_vr_2262_extraction.json'
    )
    
    # Extract VR-29053
    extract_vr_document(
        doc_path='attached_assets/29053.A_B Redline_1753984300171.docx',
        vr_number='29053',
        revision='A/B',
        output_path='server/extraction/final_vr_29053_extraction.json'
    )


if __name__ == "__main__":
    main()