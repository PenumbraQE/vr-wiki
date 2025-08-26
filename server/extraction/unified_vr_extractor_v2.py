#!/usr/bin/env python3
"""
Unified VR Document Extractor V2 for VR-2262 and VR-29053
Enhanced table structure handling for multi-defect tables
Accurately extracts defect information and images with proper categorization
"""

import json
import base64
import re
import sys
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from docx import Document
import zipfile


class UnifiedVRExtractorV2:
    """Enhanced unified extractor with better table structure understanding"""
    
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
            
            # Step 3: Extract defect sections using smart table parsing
            self._extract_all_defects()
            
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
                
                # Store TOC entry
                self.toc_data.append({
                    'index': len(self.toc_data),
                    'title': title,
                    'scrap_code': scrap_code,
                    'page': page
                })
                
        self.log(f"Parsed {len(self.toc_data)} TOC entries")
    
    def _extract_all_defects(self):
        """Extract all defects using intelligent table parsing"""
        
        # Process content tables (skip TOC at index 0)
        current_toc_idx = 0
        
        for table_idx in range(1, len(self.doc.tables)):
            table = self.doc.tables[table_idx]
            
            # Analyze table structure
            defect_blocks = self._identify_defect_blocks(table)
            
            for block in defect_blocks:
                # Match block to TOC entry
                if current_toc_idx < len(self.toc_data):
                    toc_entry = self.toc_data[current_toc_idx]
                    section = self._extract_defect_block(table, block, toc_entry)
                    
                    if section:
                        self.sections.append(section)
                        self.log(f"Extracted: {section['title']} ({section['scrap_code']}) with {len(section['images'])} images")
                        current_toc_idx += 1
    
    def _identify_defect_blocks(self, table) -> List[Dict]:
        """Identify separate defect blocks within a table"""
        blocks = []
        current_block = None
        
        # Get column headers
        headers = []
        if len(table.rows) > 0:
            headers = [cell.text.strip().upper() for cell in table.rows[0].cells]
        
        for row_idx, row in enumerate(table.rows):
            # Check if this row starts a new defect block
            first_cell_text = row.cells[0].text.strip() if row.cells else ""
            
            # New block indicators
            if any([
                'Scrap Tracking Code' in first_cell_text and row_idx > 0,
                self._is_defect_title(first_cell_text),
                row_idx == 0  # Header row starts first block
            ]):
                # Save previous block
                if current_block and current_block['end_row'] > current_block['start_row']:
                    blocks.append(current_block)
                
                # Start new block
                current_block = {
                    'start_row': row_idx,
                    'end_row': row_idx + 1,
                    'title_text': first_cell_text,
                    'headers': headers if row_idx == 0 else current_block.get('headers', headers) if current_block else headers
                }
            elif current_block:
                # Extend current block
                current_block['end_row'] = row_idx + 1
        
        # Save last block
        if current_block and current_block['end_row'] > current_block['start_row']:
            blocks.append(current_block)
        
        return blocks
    
    def _is_defect_title(self, text: str) -> bool:
        """Check if text appears to be a defect title"""
        # Check against known defect titles from TOC
        for toc_entry in self.toc_data:
            if toc_entry['title'].lower() in text.lower():
                return True
        
        # Check for common patterns
        title_patterns = [
            r'^[A-Z][A-Z\s]+$',  # All caps title
            r'^\d{3}',  # Starts with 3-digit code
        ]
        
        for pattern in title_patterns:
            if re.match(pattern, text) and len(text) < 100:
                return True
                
        return False
    
    def _extract_defect_block(self, table, block: Dict, toc_entry: Dict) -> Optional[Dict]:
        """Extract a single defect block from table"""
        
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
        
        # Identify column types from headers
        headers = block.get('headers', [])
        accept_cols = set()
        reject_cols = set()
        reference_cols = set()
        
        for col_idx, header in enumerate(headers):
            header_upper = header.upper()
            if 'ACCEPT' in header_upper and 'UNACCEPT' not in header_upper:
                accept_cols.add(col_idx)
            elif 'REJECT' in header_upper or 'UNACCEPT' in header_upper:
                reject_cols.add(col_idx)
            elif 'REFERENCE' in header_upper or 'REF' in header_upper:
                reference_cols.add(col_idx)
        
        # Process rows in this block
        current_field = None
        field_content = {}
        
        for row_idx in range(block['start_row'], block['end_row']):
            if row_idx >= len(table.rows):
                break
                
            row = table.rows[row_idx]
            
            # Skip header row
            if row_idx == 0:
                continue
            
            # Process each cell
            for col_idx, cell in enumerate(row.cells):
                cell_text = cell.text.strip()
                
                # Check for field labels in first two columns
                if col_idx < 2 and cell_text:
                    field_type = self._identify_field_type(cell_text)
                    if field_type:
                        current_field = field_type
                        # Initialize field if needed
                        if current_field not in field_content:
                            field_content[current_field] = []
                    elif current_field and not self._is_label_text(cell_text):
                        # Add content to current field
                        field_content[current_field].append(cell_text)
                
                # Extract images from any column
                images = self._extract_images_from_cell(cell)
                for img in images:
                    # Category is already determined by context in _extract_images_from_cell
                    # Just add additional metadata
                    img['row'] = row_idx
                    img['column'] = col_idx
                    img['scrap_code'] = toc_entry['scrap_code']
                    img['defect_title'] = toc_entry['title']
                    section['images'].append(img)
        
        # Compile field content
        for field, content_list in field_content.items():
            if content_list:
                section[field] = ' '.join(content_list).strip()
        
        return section
    
    def _identify_field_type(self, text: str) -> Optional[str]:
        """Identify field type from text"""
        text_lower = text.lower()
        
        # Direct field mappings
        field_map = {
            'issue': ['issue', 'problem', 'defect description'],
            'standard': ['standard', 'specification', 'requirement'],
            'minimum_acceptable': ['minimum acceptable', 'minimum', 'min acceptable', 'acceptance'],
            'rationale': ['rationale', 'reason', 'justification'],
            'application': ['application', 'applies to', 'applicable', 'products'],
            'exception': ['exception', 'note', 'special case']
        }
        
        for field, keywords in field_map.items():
            for keyword in keywords:
                if keyword in text_lower and len(text) < 50:
                    return field
        
        return None
    
    def _is_label_text(self, text: str) -> bool:
        """Check if text is a label rather than content"""
        labels = [
            'Scrap Tracking Code', 'Visual Reference Title', 'Page',
            'ACCEPT', 'REJECT', 'REFERENCE', 'Application:', 'Issue:',
            'Standard:', 'Minimum:', 'Rationale:', 'Exception:', 'Note:'
        ]
        
        for label in labels:
            if label.lower() in text.lower() and len(text) < 50:
                return True
                
        return False
    
    def _extract_images_from_cell(self, cell) -> List[Dict]:
        """Extract all images from a table cell with context-aware categorization"""
        images = []
        
        try:
            # Get full cell text for context
            cell_text = cell.text.strip()
            
            # Track position and context for each paragraph
            for para_idx, paragraph in enumerate(cell.paragraphs):
                para_text = paragraph.text.strip()
                
                # Determine category from paragraph text or nearby text
                category = self._determine_category_from_context(para_text, cell_text)
                
                for run in paragraph.runs:
                    # Check for embedded images
                    if 'r:embed' in run.element.xml:
                        embed_ids = re.findall(r'r:embed="([^"]+)"', run.element.xml)
                        
                        for embed_id in embed_ids:
                            if embed_id in self.image_relationships:
                                image_path = self.image_relationships[embed_id]
                                image_data = self._extract_image_data(image_path)
                                
                                if image_data:
                                    # Add context-based category
                                    image_data['category'] = category
                                    image_data['context_text'] = para_text[:100] if para_text else cell_text[:100]
                                    images.append(image_data)
                                    
        except Exception as e:
            self.log(f"Error extracting images from cell: {e}")
            
        return images
    
    def _determine_category_from_context(self, para_text: str, cell_text: str) -> str:
        """Determine image category from surrounding text context"""
        
        # Combine both texts for analysis
        context = (para_text + ' ' + cell_text).upper()
        
        # Check for explicit category markers
        if any(marker in context for marker in ['REJECT', 'UNACCEPT', 'FAIL', 'BAD', 'NOT ACCEPT']):
            return 'REJECT'
        elif any(marker in context for marker in ['ACCEPT', 'PASS', 'GOOD', 'OK']) and 'UNACCEPT' not in context and 'NOT ACCEPT' not in context:
            return 'ACCEPT'
        elif any(marker in context for marker in ['REFERENCE', 'REF', 'EXAMPLE', 'STANDARD']):
            return 'REFERENCE'
        
        # Check for specific phrases
        if 'MINIMUM ACCEPT' in context:
            return 'ACCEPT'
        elif 'SCRAP' in context or 'DEFECT' in context:
            return 'REJECT'
        
        return 'UNKNOWN'
    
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
    extractor = UnifiedVRExtractorV2(doc_path, vr_number, revision)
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