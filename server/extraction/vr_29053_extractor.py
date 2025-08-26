#!/usr/bin/env python3
"""
VR-29053 Glue-on-Hub Issues Extractor
Extracts defect codes, titles, and images from VR-29053 A/B Redline document
Using simple tabular format parsing approach
"""

import json
import base64
from docx import Document
from docx.shared import Inches
import io
import re

def extract_vr_29053():
    """Extract VR-29053 data in the same format as VR-2261 for consistency"""
    
    # Table of Contents from the document
    toc_data = [
        {"code": "302", "title": "Hub Crack", "page": 4},
        {"code": "306", "title": "Taper Shape Compromised", "page": 4},
        {"code": "307", "title": "Void in Hub", "page": 5},
        {"code": "309", "title": "Particulate in Hub", "page": 6},
        {"code": "313", "title": "Damaged/Incomplete Luer Thread", "page": 7},
        {"code": "316", "title": "Bubbles in Glue", "page": 8},
        {"code": "317", "title": "Incomplete Glue", "page": 9},
        {"code": "318", "title": "Catheter Not Fully Inserted into Hub", "page": 9},
        {"code": "319", "title": "Glue in Hub Taper", "page": 10},
        {"code": "320", "title": "Hub Surface Defect", "page": 11}
    ]
    
    try:
        doc = Document('attached_assets/29053.A_B Redline_1753984300171.docx')
        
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
                "sectionId": f"vr29053_section_{i+1}",
                "title": toc_item["title"],
                "defectCode": toc_item["code"],
                "category": categorize_defect(toc_item["code"]),
                "page": toc_item["page"],
                "description": f"Glue-on-hub issue: {toc_item['title']}",
                "acceptance_criteria": get_acceptance_criteria(toc_item["title"]),
                "images": section_images
            }
            
            sections.append(section)
        
        print(f"VR-29053 extraction completed: {len(sections)} sections, {len(all_images)} images")
        return sections
        
    except Exception as e:
        print(f"Error processing VR-29053: {e}")
        return []

def categorize_defect(code):
    """Categorize defects by code range for VR-29053"""
    if code.startswith("30"):
        return "Hub & Structural Issues"
    elif code.startswith("31"):
        return "Glue & Assembly Issues"
    else:
        return "Quality Control"

def get_acceptance_criteria(title):
    """Get basic acceptance criteria based on defect title"""
    criteria_map = {
        "Hub Crack": "No cracking/crazing acceptable",
        "Taper Shape Compromised": "Slight irregularities acceptable if lead-in function maintained",
        "Void in Hub": "Voids ≤0.6mm² acceptable per TAPPI chart",
        "Particulate in Hub": "Fully embedded particulate acceptable if not visible at 18\"",
        "Damaged/Incomplete Luer Thread": "Minor damage acceptable if FX-15065 connects properly",
        "Bubbles in Glue": "Bubbles acceptable if not visible at 18\" with unaided eye",
        "Incomplete Glue": "Incomplete glue ≤1mm at proximal end acceptable",
        "Catheter Not Fully Inserted into Hub": "Catheter must be fully inserted - reject all",
        "Glue in Hub Taper": "No glue in hub taper acceptable - reject all",
        "Hub Surface Defect": "Surface defects acceptable except within 2mm of taper start"
    }
    return criteria_map.get(title, "Follow standard quality control procedures")

if __name__ == "__main__":
    sections = extract_vr_29053()
    
    # Save to JSON file
    output_data = {
        "vr_number": "VR-29053",
        "revision": "A/B",
        "title": "Glue-on-Hub Issues Visual Reference Standards",
        "sections": sections,
        "extraction_date": "2025-01-31",
        "total_sections": len(sections),
        "total_images": sum(len(s["images"]) for s in sections)
    }
    
    with open('server/extraction/vr_29053_extraction.json', 'w') as f:
        json.dump(output_data, f, indent=2)
    
    print(f"VR-29053 extraction saved: {output_data['total_sections']} sections, {output_data['total_images']} images")