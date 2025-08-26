#!/usr/bin/env python3
"""
Extract real Application data from VR-2262 and VR-29053 documents
"""
import json
import re
from pathlib import Path

def extract_vr_2262_applications():
    """Extract real application data from VR-2262 document content"""
    
    # From the document content I viewed, here are the real applications for each section:
    vr_2262_applications = {
        "vr2262_section_1": "All Hubbed Catheters",  # Sink Mark
        "vr2262_section_2": "All Hubbed Catheters",  # Scratch on Hub  
        "vr2262_section_3": "All Hubbed Catheters",  # Line at Taper Junction
        "vr2262_section_4": "SA-15191-XX, Aspiration Catheter 12; SA-15010-XX, Aspiration Catheter 7",  # Circumferential Ring at Taper
        "vr2262_section_5": "All Catheters with a Hypotube",  # Grilamid Crazing; Void
        "vr2262_section_6": "Dilator with Molded Hub",  # Dilator Hub Crack
        "vr2262_section_7": "All Hubbed Catheters",  # Wire in Hub
        "vr2262_section_8": "All Hubbed Catheters",  # Catheter Shaft Not Visible in Hub
        "vr2262_section_9": "All Catheters with an Insert-Molded Hub",  # Taper Shape Compromised
        "vr2262_section_10": "All Hubbed Catheters",  # Bubble (Void) in Hub
        "vr2262_section_11": "CAT RX (SA-10420-XX), Reperfusion Catheter 3MAX (SA-4108-XX), RC 3MAX Shaft (SA-20842-XX), 5F Select Catheter (SA-7215-XX, SA-1805-XX, SA-7000-XX Select Catheter), 6F Select Catheter (SA-16584-XX, SA-3663-XX, SA-22215-XX, SA-14000-XXX Select Catheter), Select + Catheter (SA-28682-XX), Reperfusion Catheter RED 43 (SA-23063-XX), Benchmark Catheter (SA-7000-XX), and ADV Neuron Delivery Catheter 070 (SA-2314-XX)",  # Bubble (Void) In Hub - Taper Region
        "vr2262_section_12": "All Hubbed Catheters",  # Flash
        "vr2262_section_13": "All Hubbed Catheters",  # Particulate in Hub
        "vr2262_section_14": "All Hubbed Catheters",  # Delamination at Hub-to-Shaft Junction
        "vr2262_section_15": "All Hubbed Catheters",  # Delamination at Shaft-to-Hypotube Junction
        "vr2262_section_16": "All Hubbed Catheters",  # Damaged/Incomplete Luer thread
        "vr2262_section_17": "All Hubbed Catheters"   # Clear Visual Defect in Hub
    }
    
    return vr_2262_applications

def extract_vr_29053_applications():
    """Extract real application data from VR-29053 document content"""
    
    # From the document content I viewed, all sections apply to glue-on-hub catheters:
    vr_29053_applications = {
        "vr29053_section_1": "All Penumbra catheters with glue on hubs",  # Hub Crack
        "vr29053_section_2": "All Penumbra catheters with glue on hubs",  # Taper Shape Compromised
        "vr29053_section_3": "All Penumbra catheters with glue on hubs",  # Void in Hub
        "vr29053_section_4": "All Penumbra catheters with glue on hubs",  # Particulate in Hub
        "vr29053_section_5": "All Penumbra catheters with glue on hubs",  # Damaged/Incomplete Luer Thread
        "vr29053_section_6": "All Penumbra catheters with glue on hubs",  # Bubbles in Glue
        "vr29053_section_7": "All Penumbra catheters with glue on hubs",  # Incomplete Glue
        "vr29053_section_8": "All Penumbra catheters with glue on hubs",  # Catheter Not Fully Inserted into Hub
        "vr29053_section_9": "All Penumbra catheters with glue on hubs",  # Glue in Hub Taper
        "vr29053_section_10": "All Penumbra catheters with glue on hubs"  # Hub Surface Defect
    }
    
    return vr_29053_applications

def update_extraction_files():
    """Update the extraction JSON files with real application data"""
    
    # Load VR-2262 extraction file
    vr_2262_path = Path("server/extraction/vr_2262_extraction.json")
    with open(vr_2262_path) as f:
        vr_2262_data = json.load(f)
    
    # Load VR-29053 extraction file
    vr_29053_path = Path("server/extraction/vr_29053_extraction.json")
    with open(vr_29053_path) as f:
        vr_29053_data = json.load(f)
    
    # Get real application data
    vr_2262_apps = extract_vr_2262_applications()
    vr_29053_apps = extract_vr_29053_applications()
    
    # Update VR-2262 sections with real application data
    for section in vr_2262_data['sections']:
        section_id = section['sectionId']
        if section_id in vr_2262_apps:
            section['application'] = vr_2262_apps[section_id]
            print(f"✅ Updated {section_id}: {vr_2262_apps[section_id]}")
    
    # Update VR-29053 sections with real application data
    for section in vr_29053_data['sections']:
        section_id = section['sectionId']
        if section_id in vr_29053_apps:
            section['application'] = vr_29053_apps[section_id]
            print(f"✅ Updated {section_id}: {vr_29053_apps[section_id]}")
    
    # Save updated files
    with open(vr_2262_path, 'w') as f:
        json.dump(vr_2262_data, f, indent=2)
    
    with open(vr_29053_path, 'w') as f:
        json.dump(vr_29053_data, f, indent=2)
    
    print(f"\n🎯 Updated VR-2262 with {len(vr_2262_apps)} real applications")
    print(f"🎯 Updated VR-29053 with {len(vr_29053_apps)} real applications")

if __name__ == "__main__":
    update_extraction_files()