#!/usr/bin/env python3
"""
VR Data Seeder - Populates VR documents and sections for testing
Creates sample VR data from documents 2261, 2262, and 29053
"""

import json
from datetime import datetime

def create_vr_test_data():
    """Create VR documents and sections for demonstration"""
    
    current_time = datetime.now().isoformat()
    
    # VR Documents
    vr_documents = [
        {
            "vrNumber": "VR-2261",
            "revision": "CQ",
            "title": "Catheter-Related Operations Visual Reference Standards",
            "purpose": "To define a set of visual reference standards relating to Penumbra product catheter issues and a set of criteria for acceptance or rejection of a unit exhibiting the given issue during production and/or inspection.",
            "scope": "This procedure applies to all catheter products and catheter sub-assemblies manufactured by Penumbra.",
            "definitions": [
                {
                    "term": "Visual Reference Standard",
                    "definition": "a document used to define the boundary between acceptable and unacceptable visual inspection criteria."
                },
                {
                    "term": "Coating Flowering",
                    "definition": "visible coating particulates that appear as white spots or patches on the catheter surface."
                }
            ],
            "uploadedAt": current_time
        },
        {
            "vrNumber": "VR-2262",
            "revision": "AE/AF",
            "title": "Additional Catheter Defect Standards",
            "purpose": "To supplement VR-2261 with additional catheter defect criteria for specialized manufacturing processes.",
            "scope": "Applies to specialized catheter manufacturing including tip forming and advanced coating processes.",
            "definitions": [
                {
                    "term": "Tip Flashing",
                    "definition": "excess material around the catheter tip resulting from the molding process."
                }
            ],
            "uploadedAt": current_time
        },
        {
            "vrNumber": "VR-29053",
            "revision": "A/B",
            "title": "Advanced Catheter Defect Analysis Standards",
            "purpose": "Advanced defect standards for complex catheter assemblies and multi-durometer constructions.",
            "scope": "Specialized standards for advanced catheter products with complex geometries.",
            "definitions": [
                {
                    "term": "Hypotube Stretch",
                    "definition": "elongation of the hypotube beyond acceptable tolerances."
                }
            ],
            "uploadedAt": current_time
        }
    ]
    
    # VR Sections for each document
    vr_sections = [
        # VR-2261 Sections
        {
            "documentId": 1,  # VR-2261
            "sectionId": "VR2261-01",
            "title": "Coating Flaking",
            "scrapCode": "CF001",
            "application": "All hydrophilic coated catheters",
            "page": 3,
            "difficultyRank": 2,
            "images": [
                {
                    "label": "ACCEPT - Minimal coating particulates",
                    "src": "/api/placeholder/accept-coating-1.jpg",
                    "alt": "Acceptable coating with minimal particulates"
                },
                {
                    "label": "REJECT - Excessive coating flaking",
                    "src": "/api/placeholder/reject-coating-1.jpg", 
                    "alt": "Unacceptable coating flaking"
                }
            ],
            "issue": "Hydrophilic coating exhibits flaking, peeling, or particulate generation during handling or use.",
            "standard": "Coating particulates shall not exceed 0.5mm in diameter and no more than 3 particles per 10cm of catheter length.",
            "minimumAcceptable": "Isolated coating particles <0.3mm diameter, <2 particles per 10cm length.",
            "rationale": "Coating integrity is critical for device performance and patient safety. Excessive particulates may cause embolic events."
        },
        {
            "documentId": 1,  # VR-2261
            "sectionId": "VR2261-02",
            "title": "Uneven Coating",
            "scrapCode": "UC002",
            "application": "Hydrophilic coated catheters",
            "page": 5,
            "difficultyRank": 3,
            "images": [
                {
                    "label": "ACCEPT - Uniform coating thickness",
                    "src": "/api/placeholder/accept-coating-2.jpg",
                    "alt": "Acceptable uniform coating"
                },
                {
                    "label": "REJECT - Uneven coating application",
                    "src": "/api/placeholder/reject-coating-2.jpg",
                    "alt": "Unacceptable uneven coating"
                }
            ],
            "issue": "Coating thickness varies significantly across the catheter surface.",
            "standard": "Coating thickness variation shall not exceed ±25% of nominal thickness.",
            "minimumAcceptable": "Coating thickness variation within ±20% of nominal thickness.",
            "rationale": "Uniform coating ensures consistent lubricious properties and prevents hot spots during insertion."
        },
        {
            "documentId": 1,  # VR-2261
            "sectionId": "VR2261-06",
            "title": "Exposed Coil",
            "scrapCode": "EC006",
            "application": "Hypotube reinforced catheters",
            "page": 12,
            "difficultyRank": 4,
            "images": [
                {
                    "label": "ACCEPT - Coil properly embedded",
                    "src": "/api/placeholder/accept-coil-1.jpg",
                    "alt": "Acceptable embedded coil"
                },
                {
                    "label": "REJECT - Exposed coil winding",
                    "src": "/api/placeholder/reject-coil-1.jpg",
                    "alt": "Unacceptable exposed coil"
                }
            ],
            "issue": "Reinforcement coil protrudes through or above the catheter wall surface.",
            "standard": "Coil winding shall be completely embedded within catheter wall material with no protrusion >0.001 inch.",
            "minimumAcceptable": "No visible coil protrusion under 10x magnification.",
            "rationale": "Exposed coil can cause vessel trauma and impede smooth catheter advancement."
        },
        {
            "documentId": 1,  # VR-2261
            "sectionId": "VR2261-04",
            "title": "Bubbles in Grilamid",
            "scrapCode": "BG004",
            "application": "Grilamid hub assemblies",
            "page": 8,
            "difficultyRank": 2,
            "images": [
                {
                    "label": "ACCEPT - Minor bubbles within tolerance",
                    "src": "/api/placeholder/accept-hub-1.jpg",
                    "alt": "Acceptable minor bubbles in hub"
                },
                {
                    "label": "REJECT - Large bubbles compromising structure",
                    "src": "/api/placeholder/reject-hub-1.jpg",
                    "alt": "Unacceptable large bubbles in hub"
                }
            ],
            "issue": "Air bubbles present in molded Grilamid hub components.",
            "standard": "Individual bubbles shall not exceed 0.5mm diameter. Total bubble area <2% of hub cross-section.",
            "minimumAcceptable": "Bubbles <0.3mm diameter, total area <1% of cross-section.",
            "rationale": "Large bubbles compromise structural integrity and may cause hub failure under pressure."
        },
        
        # VR-2262 Sections  
        {
            "documentId": 2,  # VR-2262
            "sectionId": "VR2262-01",
            "title": "Tip Flashing",
            "scrapCode": "TF001",
            "application": "Molded catheter tips",
            "page": 2,
            "difficultyRank": 1,
            "images": [
                {
                    "label": "ACCEPT - Clean tip profile",
                    "src": "/api/placeholder/accept-tip-1.jpg",
                    "alt": "Acceptable clean tip"
                },
                {
                    "label": "REJECT - Excessive tip flashing",
                    "src": "/api/placeholder/reject-tip-1.jpg",
                    "alt": "Unacceptable tip flashing"
                }
            ],
            "issue": "Excess material (flashing) present around catheter tip from molding process.",
            "standard": "Tip flashing shall not extend >0.002 inch beyond nominal tip profile.",
            "minimumAcceptable": "No flashing visible under normal inspection lighting.",
            "rationale": "Tip flashing can cause trauma during insertion and affect device performance."
        },
        {
            "documentId": 2,  # VR-2262
            "sectionId": "VR2262-02", 
            "title": "Excess Material on Catheter Tip",
            "scrapCode": "EM002",
            "application": "All catheter tip configurations",
            "page": 4,
            "difficultyRank": 2,
            "images": [
                {
                    "label": "ACCEPT - Clean tip geometry",
                    "src": "/api/placeholder/accept-tip-2.jpg",
                    "alt": "Acceptable tip geometry"
                },
                {
                    "label": "REJECT - Excess tip material",
                    "src": "/api/placeholder/reject-tip-2.jpg",
                    "alt": "Unacceptable excess material"
                }
            ],
            "issue": "Additional material buildup on catheter tip affecting shape or function.",
            "standard": "Tip profile must conform to drawing specifications within ±0.001 inch.",
            "minimumAcceptable": "Tip geometry within drawing tolerances with smooth surface finish.",
            "rationale": "Excess material can alter tip performance characteristics and cause insertion difficulties."
        },
        
        # VR-29053 Sections
        {
            "documentId": 3,  # VR-29053
            "sectionId": "VR29053-01",
            "title": "Stretched Hypotube",
            "scrapCode": "SH001", 
            "application": "Hypotube reinforced assemblies",
            "page": 1,
            "difficultyRank": 4,
            "images": [
                {
                    "label": "ACCEPT - Hypotube within tolerance",
                    "src": "/api/placeholder/accept-hypotube-1.jpg",
                    "alt": "Acceptable hypotube dimensions"
                },
                {
                    "label": "REJECT - Overstretched hypotube",
                    "src": "/api/placeholder/reject-hypotube-1.jpg",
                    "alt": "Unacceptable stretched hypotube"
                }
            ],
            "issue": "Hypotube reinforcement shows evidence of excessive stretching during assembly.",
            "standard": "Hypotube length shall not exceed drawing specification by more than 2%.",
            "minimumAcceptable": "Hypotube length within 1% of drawing specification.",
            "rationale": "Stretched hypotube loses structural properties and may fail under clinical loads."
        }
    ]
    
    # Output the data
    output_data = {
        "vrDocuments": vr_documents,
        "vrSections": vr_sections,
        "timestamp": current_time,
        "summary": {
            "documents": len(vr_documents),
            "sections": len(vr_sections),
            "vr_numbers": ["VR-2261", "VR-2262", "VR-29053"]
        }
    }
    
    # Save to file
    with open('server/data/vr_seed_data.json', 'w') as f:
        json.dump(output_data, f, indent=2)
    
    print(f"Created VR seed data:")
    print(f"- {len(vr_documents)} VR documents")
    print(f"- {len(vr_sections)} VR sections")
    print(f"- Documents: {', '.join([doc['vrNumber'] for doc in vr_documents])}")
    
    return output_data

if __name__ == "__main__":
    create_vr_test_data()