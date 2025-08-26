#!/usr/bin/env python3
"""
VR-Product Association Engine
Creates intelligent associations between VR document sections and Product Master List products
"""

import json
import sys
from datetime import datetime

def create_vr_product_associations():
    """
    Create associations between VR sections and products based on:
    - VR document content and defect types
    - Product characteristics from CSV data
    - Industry knowledge of common defect patterns
    """
    
    # VR Document Sections and their product applicability
    vr_associations = {
        # VR-2261 sections (Catheter-Related Operations)
        "VR2261-01": {  # Coating Flaking
            "title": "Coating Flaking",
            "applicable_products": {
                "coated": True,  # All coated products
                "product_types": ["Catheter"],
            },
            "relevance_score": 95
        },
        "VR2261-02": {  # Uneven Coating
            "title": "Uneven Coating",
            "applicable_products": {
                "coated": True,
                "product_types": ["Catheter"],
            },
            "relevance_score": 90
        },
        "VR2261-03": {  # Coating Flowering
            "title": "Coating Flowering",
            "applicable_products": {
                "coated": True,
                "product_types": ["Catheter"],
                "coating_applications": ["Hydrophilic"]
            },
            "relevance_score": 85
        },
        "VR2261-04": {  # Bubbles in Grilamid
            "title": "Bubbles in Grilamid",
            "applicable_products": {
                "hubbed": True,
                "product_types": ["Catheter"],
                "hub_types": ["Grilamid"]
            },
            "relevance_score": 88
        },
        "VR2261-05": {  # Catheter Lip
            "title": "Catheter Lip",
            "applicable_products": {
                "product_types": ["Catheter"],
                "hubbed": True
            },
            "relevance_score": 82
        },
        "VR2261-06": {  # Exposed Coil
            "title": "Exposed Coil",
            "applicable_products": {
                "hypotube_product": True,
                "product_types": ["Catheter", "Pusher"]
            },
            "relevance_score": 92
        },
        "VR2261-07": {  # Rough Transition
            "title": "Rough Transition",
            "applicable_products": {
                "product_types": ["Catheter"],
                "product_sub_types": ["Multi-Durometer", "Transition"]
            },
            "relevance_score": 80
        },
        "VR2261-08": {  # Separated Transition
            "title": "Separated Transition",
            "applicable_products": {
                "product_types": ["Catheter"],
                "product_sub_types": ["Multi-Durometer", "Transition"]
            },
            "relevance_score": 85
        },
        
        # VR-2262 sections (Additional Catheter Standards)
        "VR2262-01": {  # Tip Flashing
            "title": "Tip Flashing",
            "applicable_products": {
                "product_types": ["Catheter", "Pusher"],
            },
            "relevance_score": 78
        },
        "VR2262-02": {  # Excess Material on Catheter Tip
            "title": "Excess Material on Catheter Tip",
            "applicable_products": {
                "product_types": ["Catheter"],
            },
            "relevance_score": 75
        },
        "VR2262-03": {  # Misaligned Catheter Tip
            "title": "Misaligned Catheter Tip",
            "applicable_products": {
                "product_types": ["Catheter"],
            },
            "relevance_score": 80
        },
        
        # VR-29053 sections (Advanced Defect Standards)
        "VR29053-01": {  # Stretched Hypotube
            "title": "Stretched Hypotube",
            "applicable_products": {
                "hypotube_product": True,
                "product_types": ["Catheter", "Pusher"]
            },
            "relevance_score": 90
        },
        "VR29053-02": {  # Misaligned Extrusions
            "title": "Misaligned Extrusions",
            "applicable_products": {
                "product_types": ["Catheter"],
                "product_sub_types": ["Multi-Durometer", "Extrusion"]
            },
            "relevance_score": 83
        },
        "VR29053-03": {  # Overlap Gap at Midjoint
            "title": "Overlap Gap at Midjoint",
            "applicable_products": {
                "product_types": ["Catheter"],
                "product_sub_types": ["Multi-Durometer", "Joint"]
            },
            "relevance_score": 87
        }
    }
    
    # Load product data from CSV import
    try:
        with open('server/data/product_master_import.json', 'r') as f:
            import_data = json.load(f)
        products = import_data['products']
    except FileNotFoundError:
        print("Error: Product master import file not found. Run CSV importer first.")
        return
    
    # Create associations
    associations = []
    current_time = datetime.now().isoformat()
    
    for vr_section_id, vr_data in vr_associations.items():
        applicable_criteria = vr_data["applicable_products"]
        
        for product_idx, product in enumerate(products):
            is_applicable = True
            match_reasons = []
            
            # Check coated requirement
            if "coated" in applicable_criteria:
                if product["coated"] != applicable_criteria["coated"]:
                    is_applicable = False
                else:
                    match_reasons.append("coated product")
            
            # Check hubbed requirement
            if "hubbed" in applicable_criteria:
                if product["hubbed"] != applicable_criteria["hubbed"]:
                    is_applicable = False
                else:
                    match_reasons.append("hubbed product")
            
            # Check hypotube requirement
            if "hypotube_product" in applicable_criteria:
                if product["hypotubeProduct"] != applicable_criteria["hypotube_product"]:
                    is_applicable = False
                else:
                    match_reasons.append("hypotube product")
            
            # Check product type
            if "product_types" in applicable_criteria:
                if product["productType"] not in applicable_criteria["product_types"]:
                    is_applicable = False
                else:
                    match_reasons.append(f"product type: {product['productType']}")
            
            # Check product sub-type (partial matching for flexibility)
            if "product_sub_types" in applicable_criteria and product["productSubType"]:
                sub_type_match = False
                for required_sub_type in applicable_criteria["product_sub_types"]:
                    if required_sub_type.lower() in product["productSubType"].lower():
                        sub_type_match = True
                        match_reasons.append(f"sub-type: {product['productSubType']}")
                        break
                if not sub_type_match:
                    is_applicable = False
            
            # Check coating application (if specified)
            if "coating_applications" in applicable_criteria and product["coatingApplication"]:
                app_match = False
                for required_app in applicable_criteria["coating_applications"]:
                    if required_app.lower() in product["coatingApplication"].lower():
                        app_match = True
                        match_reasons.append(f"coating: {product['coatingApplication']}")
                        break
                if not app_match:
                    is_applicable = False
            
            # Check hub type (if specified)
            if "hub_types" in applicable_criteria and product["hubType"]:
                hub_match = False
                for required_hub in applicable_criteria["hub_types"]:
                    if required_hub.lower() in product["hubType"].lower():
                        hub_match = True
                        match_reasons.append(f"hub type: {product['hubType']}")
                        break
                if not hub_match:
                    is_applicable = False
            
            # Create association if product matches criteria
            if is_applicable:
                association = {
                    "vrSectionId": vr_section_id,
                    "productId": product_idx + 1,  # Temporary ID, will be mapped during import
                    "relevanceScore": vr_data["relevance_score"],
                    "associationType": "intelligent",
                    "notes": f"VR defect '{vr_data['title']}' applies to {product['productDescription']} - Match: {', '.join(match_reasons)}",
                    "createdAt": current_time
                }
                associations.append(association)
    
    print(f"Created {len(associations)} VR-to-Product associations")
    
    # Update the import data with VR associations
    if "defectProductAssociations" not in import_data:
        import_data["defectProductAssociations"] = []
    
    import_data["defectProductAssociations"].extend(associations)
    
    # Save updated import data
    with open('server/data/product_master_import.json', 'w') as f:
        json.dump(import_data, f, indent=2)
    
    print(f"Updated import file with {len(associations)} VR associations")
    print("VR Documents Connected:")
    vr_docs = set()
    for assoc in associations:
        if assoc["vrSectionId"].startswith("VR2261"):
            vr_docs.add("VR-2261")
        elif assoc["vrSectionId"].startswith("VR2262"):
            vr_docs.add("VR-2262") 
        elif assoc["vrSectionId"].startswith("VR29053"):
            vr_docs.add("VR-29053")
    
    for doc in sorted(vr_docs):
        doc_associations = [a for a in associations if a["vrSectionId"].startswith(doc.replace("-", ""))]
        print(f"  {doc}: {len(doc_associations)} product associations")

if __name__ == "__main__":
    create_vr_product_associations()