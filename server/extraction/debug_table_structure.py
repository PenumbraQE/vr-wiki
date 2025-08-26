#!/usr/bin/env python3
"""
Debug script to understand table structure and image placement
"""

from docx import Document
import re

def debug_table_with_images(doc_path, table_idx):
    """Debug a specific table to understand image placement"""
    
    doc = Document(doc_path)
    
    if table_idx >= len(doc.tables):
        print(f"Table {table_idx} not found")
        return
    
    table = doc.tables[table_idx]
    print(f"\n===== Table {table_idx} Debug =====")
    print(f"Dimensions: {len(table.rows)} rows x {len(table.columns)} columns\n")
    
    # Check each cell for images and text
    for row_idx, row in enumerate(table.rows[:20]):  # First 20 rows
        for col_idx, cell in enumerate(row.cells):
            cell_text = cell.text.strip()
            
            # Check for images in cell
            has_images = False
            image_count = 0
            image_positions = []
            
            for para_idx, paragraph in enumerate(cell.paragraphs):
                para_text = paragraph.text.strip()
                
                for run in paragraph.runs:
                    if 'r:embed' in run.element.xml:
                        has_images = True
                        image_count += 1
                        image_positions.append({
                            'para_idx': para_idx,
                            'para_text': para_text[:50],
                            'run_text': run.text.strip()[:50] if run.text else ''
                        })
            
            if has_images or (cell_text and any(word in cell_text.upper() for word in ['ACCEPT', 'REJECT', 'REFERENCE'])):
                print(f"\n[{row_idx},{col_idx}]: {image_count} image(s)")
                print(f"  Cell text: {cell_text[:100]}")
                
                if image_positions:
                    for pos in image_positions:
                        print(f"  Image in para {pos['para_idx']}: '{pos['para_text']}'")
                
                # Show all paragraphs in cell with images
                if has_images:
                    print(f"  All paragraphs in cell:")
                    for para_idx, para in enumerate(cell.paragraphs):
                        text = para.text.strip()
                        if text:
                            print(f"    Para {para_idx}: {text[:80]}")

# Debug VR-2262 tables
print("\n===== VR-2262 DOCUMENT =====")
debug_table_with_images('attached_assets/2262.AE_AF Redline_1753984300170.docx', 1)  # First defect table
debug_table_with_images('attached_assets/2262.AE_AF Redline_1753984300170.docx', 2)  # Second defect table

print("\n\n===== VR-29053 DOCUMENT =====")
debug_table_with_images('attached_assets/29053.A_B Redline_1753984300171.docx', 1)  # First defect table
debug_table_with_images('attached_assets/29053.A_B Redline_1753984300171.docx', 4)  # Another defect table