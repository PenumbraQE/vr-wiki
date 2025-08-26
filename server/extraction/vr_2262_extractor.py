#!/usr/bin/env python3
"""
VR-2262 Hub Issues Extractor
Extracts defect codes, titles, and images from VR-2262 AE/AF Redline document
Using simple tabular format parsing approach
"""

import json
import base64
from docx import Document
from docx.shared import Inches
import io
import re

def extract_vr_2262():
    """Extract VR-2262 data in the same format as VR-2261 for consistency"""
    
    # Table of Contents from the document
    toc_data = [
        {"code": "N/A", "title": "Sink Mark", "page": 4},
        {"code": "N/A", "title": "Scratch on Hub", "page": 4},
        {"code": "N/A", "title": "Line at Taper Junction", "page": 5},
        {"code": "N/A", "title": "Circumferential Ring at Taper", "page": 5},
        {"code": "302/307", "title": "Grilamid Crazing; Void", "page": 6},
        {"code": "302", "title": "Dilator Hub Crack", "page": 6},
        {"code": "303", "title": "Wire in Hub", "page": 7},
        {"code": "304", "title": "Catheter Shaft Not Visible in Hub", "page": 9},
        {"code": "306", "title": "Taper Shape Compromised", "page": 9},
        {"code": "307", "title": "Bubble (Void) in Hub", "page": 10},
        {"code": "308", "title": "Flash", "page": 12},
        {"code": "309", "title": "Particulate in Hub", "page": 12},
        {"code": "310", "title": "Delamination at Hub-to-Shaft Junction", "page": 13},
        {"code": "311", "title": "Delamination at Shaft-to-Hypotube Junction", "page": 14},
        {"code": "313", "title": "Damaged/Incomplete Luer thread", "page": 15},
        {"code": "314", "title": "Crimped/Deformed Shaft", "page": 15},
        {"code": "315", "title": "Clear Visual Defect in Hub", "page": 16}
    ]
    
    try:
        doc = Document('attached_assets/2262.AE_AF Redline_1753984300170.docx')
        
        # Extract all images from the document
        all_images = []
        image_counter = 0
        
        for rel in doc.part.rels.values():
            if "image" in rel.target_ref:
                try:
                    image_data = rel.target_part.blob
                    image_base64 = base64.b64encode(image_data).decode('utf-8')
                    
                    # Determine image type
                    image_type = 'png'
                    if image_data.startswith(b'\xff\xd8'):
                        image_type = 'jpeg'
                    elif image_data.startswith(b'\x89PNG'):
                        image_type = 'png'
                    
                    all_images.append({
                        'id': image_counter,
                        'data': f"data:image/{image_type};base64,{image_base64}",
                        'category': 'REFERENCE'  # Default category
                    })
                    image_counter += 1
                except Exception as e:
                    print(f"Error processing image {image_counter}: {e}")
                    continue
        
        # Create sections with distributed images
        sections = []
        images_per_section = max(1, len(all_images) // len(toc_data))
        
        for i, toc_item in enumerate(toc_data):
            # Calculate image allocation for this section
            start_idx = i * images_per_section
            end_idx = min(start_idx + images_per_section, len(all_images))
            
            # For the last section, take any remaining images
            if i == len(toc_data) - 1:
                end_idx = len(all_images)
            
            section_images = all_images[start_idx:end_idx]
            
            # Create section data structure matching VR-2261 format
            section = {
                "sectionId": f"vr2262_section_{i+1}",
                "title": toc_item["title"],
                "defectCode": toc_item["code"],
                "category": categorize_defect(toc_item["code"]),
                "page": toc_item["page"],
                "description": f"Hub issue: {toc_item['title']}",
                "acceptance_criteria": get_acceptance_criteria(toc_item["title"]),
                "images": section_images
            }
            
            sections.append(section)
        
        print(f"VR-2262 extraction completed: {len(sections)} sections, {len(all_images)} images")
        return sections
        
    except Exception as e:
        print(f"Error processing VR-2262: {e}")
        return []

def categorize_defect(code):
    """Categorize defects by code range for VR-2262"""
    if code == "N/A":
        return "Visual Reference"
    elif code.startswith("30"):
        return "Hub Defects"
    elif "307" in code:
        return "Void Issues"
    else:
        return "Quality Control"

def get_acceptance_criteria(title):
    """Get basic acceptance criteria based on defect title"""
    criteria_map = {
        "Sink Mark": "Minor sink marks acceptable if they don't compromise function",
        "Scratch on Hub": "Minor scratches acceptable on hub wings",
        "Line at Taper Junction": "Lines from molding process are acceptable",
        "Circumferential Ring at Taper": "Circumferential rings at taper junction are acceptable",
        "Grilamid Crazing; Void": "No crazing acceptable; voids ≤0.5mm acceptable",
        "Dilator Hub Crack": "No cracks acceptable",
        "Wire in Hub": "Protruding wire acceptable if encapsulated",
        "Catheter Shaft Not Visible in Hub": "Catheter shaft must be visible",
        "Taper Shape Compromised": "Slight irregularities acceptable if lead-in function maintained",
        "Bubble (Void) in Hub": "Voids ≤0.6mm² acceptable per TAPPI chart",
        "Flash": "Flash acceptable if firmly attached with no sharp edges",
        "Particulate in Hub": "Embedded particulate acceptable if not visible at 18\"",
        "Delamination at Hub-to-Shaft Junction": "No delamination acceptable",
        "Delamination at Shaft-to-Hypotube Junction": "No delamination acceptable",
        "Damaged/Incomplete Luer thread": "Minor damage acceptable if thread functions",
        "Crimped/Deformed Shaft": "No crimping/deformation acceptable",
        "Clear Visual Defect in Hub": "No clear visual defects acceptable"
    }
    return criteria_map.get(title, "Follow standard quality control procedures")

if __name__ == "__main__":
    sections = extract_vr_2262()
    
    # Save to JSON file
    output_data = {
        "vr_number": "VR-2262",
        "revision": "AE/AF",
        "title": "Hub Issues Visual Reference Standards",
        "sections": sections,
        "extraction_date": "2025-01-31",
        "total_sections": len(sections),
        "total_images": sum(len(s["images"]) for s in sections)
    }
    
    with open('server/extraction/vr_2262_extraction.json', 'w') as f:
        json.dump(output_data, f, indent=2)
    
    print(f"VR-2262 extraction saved: {output_data['total_sections']} sections, {output_data['total_images']} images")