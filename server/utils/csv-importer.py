#!/usr/bin/env python3
"""
CSV Data Import Script for VR Wiki Product Master List
Imports product data from CSV and generates defect-product associations and categories
"""

import pandas as pd
import json
import sys
import os
from datetime import datetime

def parse_boolean(value):
    """Convert Yes/No strings to boolean"""
    if pd.isna(value) or str(value).strip() == '':
        return False
    return str(value).strip().lower() == 'yes'

def clean_text(value):
    """Clean and normalize text values"""
    if pd.isna(value):
        return None
    text = str(value).strip()
    return text if text and text != 'Not Applicable' else None

def import_csv_to_json(csv_path, output_path):
    """Import CSV data and convert to JSON format for database import"""
    
    print(f"Reading CSV file: {csv_path}")
    
    # Read CSV with detected encoding
    try:
        df = pd.read_csv(csv_path, encoding='Windows-1252')
    except Exception as e:
        print(f"Error reading CSV: {e}")
        return False
    
    print(f"Loaded {len(df)} product records")
    
    # Clean column names (remove extra spaces)
    df.columns = df.columns.str.strip()
    
    # Convert data to the format expected by our database schema
    products = []
    defect_categories = []
    defect_product_associations = []
    
    current_time = datetime.now().isoformat()
    
    # Process each product
    for index, row in df.iterrows():
        product = {
            "documentNumber": str(row["Document Number"]).strip(),
            "productDescription": str(row["Product Description"]).strip(),
            "productType": str(row["Product Type"]).strip(),
            "productSubType": clean_text(row["Product Sub-Type"]),
            "hypotubeProduct": parse_boolean(row["Hypotube Product (Y/N)"]),
            "hubbed": parse_boolean(row["Hubbed (Y/N)"]),
            "hubType": clean_text(row["Hub Type"]),
            "coated": parse_boolean(row["Coated (Y/N)"]),
            "coatingApplication": clean_text(row["Coating Application"]),
            "dilator": parse_boolean(row["Dilator (Y/N)"]),
            "createdAt": current_time
        }
        products.append(product)
    
    # Generate defect categories based on product types and characteristics
    product_types = df["Product Type"].unique()
    category_mapping = {
        "Catheter": ["COATING", "STRUCTURAL", "ASSEMBLY", "TRANSITION", "TIP"],
        "Packaging": ["CONTAMINATION", "LABELING", "INTEGRITY"],
        "Electro-Mechanical": ["ELECTRICAL", "MECHANICAL", "ASSEMBLY"],
        "Aspiration Tubing": ["STRUCTURAL", "ASSEMBLY", "COATING"],
        "Platinum and Coil": ["STRUCTURAL", "ASSEMBLY", "CONTAMINATION"],
        "Pusher": ["STRUCTURAL", "TIP", "ASSEMBLY"],
        "Pump MAX": ["MECHANICAL", "ELECTRICAL", "ASSEMBLY"],
        "Separator": ["STRUCTURAL", "ASSEMBLY"],
        "Separator 3D": ["STRUCTURAL", "ASSEMBLY", "DIMENSIONAL"],
        "Sepatator 3D": ["STRUCTURAL", "ASSEMBLY", "DIMENSIONAL"]  # Note: typo in original data
    }
    
    severity_mapping = {
        "COATING": 2,      # Major
        "STRUCTURAL": 3,   # Critical
        "ASSEMBLY": 2,     # Major
        "TRANSITION": 2,   # Major
        "TIP": 2,         # Major
        "CONTAMINATION": 3, # Critical
        "LABELING": 1,     # Minor
        "INTEGRITY": 3,    # Critical
        "ELECTRICAL": 3,   # Critical
        "MECHANICAL": 2,   # Major
        "DIMENSIONAL": 2   # Major
    }
    
    category_descriptions = {
        "COATING": "Defects related to hydrophilic coating application, quality, and adherence",
        "STRUCTURAL": "Defects affecting the structural integrity of the device",
        "ASSEMBLY": "Defects in device assembly, joints, and connections",
        "TRANSITION": "Defects in material transitions and extrusion junctions",
        "TIP": "Defects specific to device tips and distal ends",
        "CONTAMINATION": "Presence of foreign particles or contaminants",
        "LABELING": "Incorrect or missing labeling and documentation",
        "INTEGRITY": "Package or container integrity issues",
        "ELECTRICAL": "Electrical component or connection defects",
        "MECHANICAL": "Mechanical component or functionality defects",
        "DIMENSIONAL": "Dimensional specification failures"
    }
    
    # Generate unique defect categories
    unique_categories = set()
    for product_type in product_types:
        if product_type in category_mapping:
            for category in category_mapping[product_type]:
                unique_categories.add(category)
    
    for category_code in unique_categories:
        category = {
            "categoryCode": category_code,
            "categoryName": category_code.title(),
            "parentCategoryId": None,
            "description": category_descriptions.get(category_code, f"Defects related to {category_code.lower()}"),
            "severityLevel": severity_mapping.get(category_code, 2),
            "createdAt": current_time,
            "productTypeApplicability": [pt for pt in product_types if category_code in category_mapping.get(pt, [])]
        }
        defect_categories.append(category)
    
    # Generate intelligent defect-product associations
    # This maps common defect patterns to product characteristics
    defect_mappings = [
        # Coating-related defects for coated products
        {
            "defect_sections": ["coating-flaking", "uneven-coating", "coating-flowering", 
                              "coating-flowering-3max", "coating-flowering-red43", "coating-flowering-tinkerbell"],
            "filter": lambda p: p["coated"],
            "relevance": 90
        },
        # Hub-related defects for hubbed products
        {
            "defect_sections": ["bubbles-in-grilamid", "catheter-lip"],
            "filter": lambda p: p["hubbed"],
            "relevance": 85
        },
        # Hypotube-related defects
        {
            "defect_sections": ["exposed-coil", "stretched-hypotube"],
            "filter": lambda p: p["hypotubeProduct"],
            "relevance": 95
        },
        # Catheter-specific defects
        {
            "defect_sections": ["rough-transition", "separated-transition", "misaligned-extrusions",
                              "overlap-gap-at-midjoint", "liner-exposure-at-midjoint", "unblended-junction"],
            "filter": lambda p: p["productType"] == "Catheter",
            "relevance": 80
        },
        # Tip-related defects for catheters
        {
            "defect_sections": ["tip-flashing", "excess-material-on-catheter-tip", "misaligned-catheter-tip"],
            "filter": lambda p: p["productType"] == "Catheter",
            "relevance": 75
        },
        # General structural defects for all products
        {
            "defect_sections": ["serpent-distal-flattening", "step-in-transition"],
            "filter": lambda p: True,
            "relevance": 60
        }
    ]
    
    # Generate associations
    association_id = 1
    for product_idx, product in enumerate(products):
        product_id = product_idx + 1  # Assuming sequential IDs starting from 1
        
        for mapping in defect_mappings:
            if mapping["filter"](product):
                for defect_section in mapping["defect_sections"]:
                    association = {
                        "vrSectionId": defect_section,
                        "productId": product_id,
                        "relevanceScore": mapping["relevance"],
                        "associationType": "category",
                        "notes": f"Auto-generated association based on product characteristics"
                    }
                    defect_product_associations.append(association)
                    association_id += 1
    
    # Create output data structure
    output_data = {
        "metadata": {
            "importDate": current_time,
            "sourceFile": csv_path,
            "totalProducts": len(products),
            "totalCategories": len(defect_categories),
            "totalAssociations": len(defect_product_associations)
        },
        "products": products,
        "defectCategories": defect_categories,
        "defectProductAssociations": defect_product_associations,
        "summary": {
            "productTypes": df["Product Type"].value_counts().to_dict(),
            "productSubTypes": df["Product Sub-Type"].value_counts().to_dict(),
            "hypotubeProducts": df["Hypotube Product (Y/N)"].value_counts().to_dict(),
            "hubbedProducts": df["Hubbed (Y/N)"].value_counts().to_dict(),
            "coatedProducts": df["Coated (Y/N)"].value_counts().to_dict()
        }
    }
    
    # Write to JSON file
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(output_data, f, indent=2, ensure_ascii=False)
    
    print(f"\nImport completed successfully!")
    print(f"Output saved to: {output_path}")
    print(f"Products: {len(products)}")
    print(f"Defect Categories: {len(defect_categories)}")
    print(f"Product-Defect Associations: {len(defect_product_associations)}")
    
    return True

if __name__ == "__main__":
    # Script can be run directly
    csv_file = "attached_assets/Product Master List(Full Product List)_1755022799480.csv"
    output_file = "server/data/product_master_import.json"
    
    # Ensure output directory exists
    os.makedirs(os.path.dirname(output_file), exist_ok=True)
    
    if import_csv_to_json(csv_file, output_file):
        print("\nNext steps:")
        print("1. Review the generated JSON file")
        print("2. Use the /api/admin/import-product-data endpoint to load into database")
        print("3. Verify data integrity and associations")
    else:
        sys.exit(1)