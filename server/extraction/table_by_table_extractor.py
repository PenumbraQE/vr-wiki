#!/usr/bin/env python3
"""
Table-by-Table VR-2261 Extractor
Processes each table sequentially, immediately extracting images when defect codes are identified
"""

import json
import re
import zipfile
from pathlib import Path
from typing import Dict, List, Any, Optional
import base64

try:
    from docx import Document
except ImportError:
    print("python-docx not available")
    Document = None

class TableByTableExtractor:
    def __init__(self):
        self.extracted_sections = {}
        self.toc_mappings = {}
        self.processing_log = []
        self.total_images = 0
        
    def extract_sequentially(self, file_path: str) -> Dict[str, Any]:
        """Extract VR data by processing tables sequentially"""
        
        self.log(f"Starting sequential extraction from {file_path}")
        
        if not Path(file_path).exists():
            self.log(f"File not found: {file_path}")
            return {
                'sections': {},
                'toc_mappings': {},
                'total_sections': 0,
                'total_images': 0,
                'processing_log': [f"File not found: {file_path}"]
            }
        
        try:
            with zipfile.ZipFile(file_path, 'r') as docx_zip:
                # Extract image relationships
                rels = self._extract_relationships(docx_zip)
                
                # Load document
                doc = Document(file_path)
                
                # Step 1: Parse TOC to get page mappings
                self._parse_toc_for_mappings(doc.tables[0])
                
                # Step 2: Process each content table immediately
                content_tables = doc.tables[1:]  # Skip TOC
                
                for table_idx, table in enumerate(content_tables):
                    self._process_table_immediately(table, table_idx, docx_zip, rels)
                
                # Step 3: Finalize extraction
                self._finalize_extraction()
                
        except Exception as e:
            self.log(f"Error during extraction: {e}")
            import traceback
            traceback.print_exc()
            
        return {
            'sections': self.extracted_sections,
            'toc_mappings': self.toc_mappings,
            'total_sections': len(self.extracted_sections),
            'total_images': self.total_images,
            'processing_log': self.processing_log
        }
    
    def _parse_toc_for_mappings(self, toc_table) -> None:
        """Parse TOC to create defect code to page mappings"""
        
        self.log("Parsing TOC for page mappings...")
        
        for row_idx, row in enumerate(toc_table.rows):
            if row_idx == 0:  # Skip header
                continue
                
            cells = [cell.text.strip() for cell in row.cells]
            
            if len(cells) >= 3 and cells[0] and cells[2]:
                title = cells[0]
                scrap_code_cell = cells[1]  # Scrap code is in second column
                page_str = cells[2]
                
                # Extract scrap code from dedicated column
                scrap_code = scrap_code_cell if scrap_code_cell and scrap_code_cell != 'N/A' else None
                
                # Create mapping
                table_index = row_idx - 1  # Corresponding content table index
                
                self.toc_mappings[table_index] = {
                    'title': title,
                    'scrap_code': scrap_code,
                    'page': page_str,
                    'expected_section_id': self._generate_section_id(title, scrap_code, page_str)
                }
                
                self.log(f"TOC mapping {table_index}: {title} ({scrap_code}) -> Page {page_str}")
    
    def _process_table_immediately(self, table, table_idx: int, docx_zip: zipfile.ZipFile, rels: Dict[str, str]) -> None:
        """Process a single table immediately upon identification"""
        
        # Get expected section info from TOC
        toc_info = self.toc_mappings.get(table_idx)
        
        if not toc_info:
            self.log(f"Warning: No TOC mapping for table {table_idx}")
            return
        
        section_id = toc_info['expected_section_id']
        self.log(f"Processing table {table_idx} -> {section_id}")
        
        # Initialize section data
        section_data = {
            'id': section_id,
            'title': toc_info['title'],
            'scrap_code': toc_info['scrap_code'],
            'page_reference': toc_info['page'],
            'table_index': table_idx,
            'images': [],
            'defect_info': {},
            'text_content': []
        }
        
        all_text = []
        
        # Process every cell immediately
        for row_idx, row in enumerate(table.rows):
            for cell_idx, cell in enumerate(row.cells):
                cell_text = cell.text.strip()
                
                if cell_text:
                    all_text.append(cell_text)
                    section_data['text_content'].append({
                        'row': row_idx,
                        'cell': cell_idx,
                        'text': cell_text
                    })
                
                # Extract images immediately from this cell
                cell_images = self._extract_cell_images_immediately(
                    cell, docx_zip, rels, row_idx, cell_idx, cell_text, section_id
                )
                section_data['images'].extend(cell_images)
        
        # Parse defect info from collected text
        full_text = ' '.join(all_text)
        section_data['defect_info'] = self._parse_defect_info(full_text)
        
        # Remove duplicates and finalize images
        section_data['images'] = self._finalize_section_images(section_data['images'], section_id, full_text)
        
        # Store section immediately
        self.extracted_sections[section_id] = section_data
        self.total_images += len(section_data['images'])
        
        self.log(f"Completed {section_id}: {len(section_data['images'])} images extracted")
    
    def _extract_cell_images_immediately(self, cell, docx_zip: zipfile.ZipFile, rels: Dict[str, str],
                                       row_idx: int, cell_idx: int, cell_text: str, section_id: str) -> List[Dict]:
        """Extract images from a cell immediately"""
        
        images = []
        
        try:
            for paragraph in cell.paragraphs:
                for run in paragraph.runs:
                    run_xml = run.element.xml
                    embed_matches = re.findall(r'r:embed="([^"]+)"', run_xml)
                    
                    for embed_id in embed_matches:
                        if embed_id in rels:
                            image_path = rels[embed_id]
                            image_data = self._extract_image_data(docx_zip, image_path)
                            
                            if image_data:
                                # Add immediate context
                                image_data.update({
                                    'section_id': section_id,
                                    'table_position': {'row': row_idx, 'cell': cell_idx},
                                    'cell_text': cell_text,
                                    'immediate_extraction': True
                                })
                                images.append(image_data)
                                
        except Exception as e:
            self.log(f"Error extracting images from cell in {section_id}: {e}")
        
        return images
    
    def _finalize_section_images(self, images: List[Dict], section_id: str, text_content: str) -> List[Dict]:
        """Remove duplicates and categorize images for a section"""
        
        # Remove duplicates by filename
        unique_images = {}
        for img in images:
            filename = img.get('filename', '')
            if filename and filename not in unique_images:
                unique_images[filename] = img
        
        finalized_images = []
        
        for img in unique_images.values():
            # Determine category
            category = self._determine_category(img.get('cell_text', ''), text_content, section_id)
            
            # Create final image entry
            final_img = {
                'src': img['src'],
                'alt': f'VR-2261 {section_id} reference',
                'label': f"{category.upper()} - {section_id}",
                'category': category,
                'filename': img.get('filename', f'table_extracted_{len(finalized_images)}'),
                'table_extracted': True,
                'section_specific': True
            }
            finalized_images.append(final_img)
        
        return finalized_images
    
    def _determine_category(self, cell_text: str, section_text: str, section_id: str) -> str:
        """Determine image category based on context"""
        
        context = (cell_text + ' ' + section_text).lower()
        
        # Enhanced pattern matching
        if re.search(r'\b(accept|minimum\s+accept|standard|acceptable)\b', context):
            return 'accept'
        elif re.search(r'\b(reject|unaccept|defect|issue)\b', context):
            return 'reject'
        elif re.search(r'\b(example|sample|illustration)\b', context):
            return 'example'
        else:
            # Default based on defect code type
            if any(code in section_id for code in ['4', '5']):  # 400s and 500s typically show defects
                return 'reject'
            else:
                return 'accept'
    
    def _parse_defect_info(self, text: str) -> Dict[str, str]:
        """Parse defect information from text"""
        
        info = {}
        
        # Extract key information
        patterns = {
            'application': r'Application[:\s]+([^.]+)',
            'issue': r'Issue[:\s]+([^.]+)',
            'standard': r'Standard[:\s]+([^.]+)',
            'minimum_acceptable': r'Minimum\s+Acceptable[:\s]+([^.]+)'
        }
        
        for key, pattern in patterns.items():
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                info[key] = match.group(1).strip()
        
        return info
    
    def _generate_section_id(self, title: str, scrap_code: Optional[str], page: str) -> str:
        """Generate section ID"""
        
        # Clean title
        base_id = re.sub(r'[^a-z0-9]', '-', title.lower())
        base_id = re.sub(r'-+', '-', base_id).strip('-')
        
        # Add scrap code prefix
        if scrap_code:
            section_id = f"{scrap_code}-{base_id}"
        else:
            section_id = f"na-{base_id}"
        
        # Add page for uniqueness
        page_num = re.search(r'\d+', page)
        if page_num:
            section_id += f"-p{page_num.group()}"
        
        return section_id
    
    def _extract_relationships(self, docx_zip: zipfile.ZipFile) -> Dict[str, str]:
        """Extract image relationships"""
        
        rels = {}
        
        try:
            rels_content = docx_zip.read('word/_rels/document.xml.rels').decode('utf-8')
            
            rel_matches = re.findall(
                r'<Relationship[^>]+Id="([^"]+)"[^>]+Type="[^"]*image[^"]*"[^>]+Target="([^"]+)"',
                rels_content
            )
            
            for rel_id, target in rel_matches:
                if not target.startswith('/'):
                    target = 'word/' + target
                rels[rel_id] = target
                
        except Exception as e:
            self.log(f"Error extracting relationships: {e}")
        
        return rels
    
    def _extract_image_data(self, docx_zip: zipfile.ZipFile, image_path: str) -> Optional[Dict]:
        """Extract and encode image data"""
        
        try:
            image_data = docx_zip.read(image_path)
            image_base64 = base64.b64encode(image_data).decode('utf-8')
            
            # Determine format
            if image_path.lower().endswith('.png'):
                format_type = 'png'
            elif image_path.lower().endswith(('.jpg', '.jpeg')):
                format_type = 'jpeg'
            else:
                format_type = 'png'
            
            return {
                'src': f"data:image/{format_type};base64,{image_base64}",
                'filename': Path(image_path).name,
                'format': format_type,
                'size': len(image_data)
            }
            
        except Exception as e:
            self.log(f"Error extracting image {image_path}: {e}")
            return None
    
    def _finalize_extraction(self) -> None:
        """Finalize extraction with summary"""
        
        # Count multi-section codes
        code_counts = {}
        for section in self.extracted_sections.values():
            code = section.get('scrap_code')
            if code:
                code_counts[code] = code_counts.get(code, 0) + 1
        
        multi_section_codes = {code: count for code, count in code_counts.items() if count > 1}
        
        self.log(f"Sequential extraction complete:")
        self.log(f"  - {len(self.extracted_sections)} sections processed")
        self.log(f"  - {self.total_images} images extracted immediately")
        self.log(f"  - {len(multi_section_codes)} multi-section codes found")
        
        for code, count in multi_section_codes.items():
            sections = [s for s in self.extracted_sections.values() if s.get('scrap_code') == code]
            self.log(f"  Code {code}: {count} sections")
            for section in sections:
                self.log(f"    - {section['title']} ({len(section['images'])} images)")
    
    def log(self, message: str) -> None:
        """Log message"""
        print(f"[Table-by-Table] {message}")
        self.processing_log.append(message)

def main():
    """Main extraction function"""
    
    extractor = TableByTableExtractor()
    vr_file = "../attached_assets/2261.CQ_1749575191591.docx"
    
    print("Starting table-by-table VR-2261 extraction...")
    result = extractor.extract_sequentially(vr_file)
    
    # Save results
    output_file = "table_by_table_extraction.json"
    with open(output_file, 'w') as f:
        json.dump(result, f, indent=2)
    
    print(f"Table-by-table extraction saved to {output_file}")
    
    # Print summary
    print(f"\nTable-by-Table Extraction Summary:")
    print(f"  Total sections: {result['total_sections']}")
    print(f"  Total images: {result['total_images']}")

if __name__ == "__main__":
    main()