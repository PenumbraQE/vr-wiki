import fs from 'fs';
import { db } from './db';
import { vrSections, vrDocuments } from '../shared/schema';
import { eq } from 'drizzle-orm';

/**
 * Load VR-2262 and VR-29053 sections into the database
 * These were missing from the main extraction and causing API errors
 */

async function loadMissingVRSections() {
  console.log('📋 LOADING MISSING VR-2262 AND VR-29053 SECTIONS...\n');
  
  // Check if VR-2262 and VR-29053 documents exist
  const docs = await db.select().from(vrDocuments).where(
    eq(vrDocuments.vrNumber, 'VR-2262')
  );
  
  let vr2262DocId: number;
  let vr29053DocId: number;
  
  if (docs.length === 0) {
    // Create VR-2262 document
    const [doc2262] = await db.insert(vrDocuments).values({
      vrNumber: 'VR-2262',
      revision: 'AE/AF Redline',
      title: 'Hub-Related Visual Reference Standards',
      documentType: 'Visual Reference Standard'
    }).returning();
    vr2262DocId = doc2262.id;
    
    // Create VR-29053 document  
    const [doc29053] = await db.insert(vrDocuments).values({
      vrNumber: 'VR-29053',
      revision: 'A/B Redline',
      title: 'Glue-On-Hub Visual Reference Standards',
      documentType: 'Visual Reference Standard'
    }).returning();
    vr29053DocId = doc29053.id;
    
    console.log(`✅ Created VR-2262 (ID: ${vr2262DocId}) and VR-29053 (ID: ${vr29053DocId})`);
  } else {
    vr2262DocId = docs[0].id;
    const docs29053 = await db.select().from(vrDocuments).where(
      eq(vrDocuments.vrNumber, 'VR-29053')
    );
    vr29053DocId = docs29053[0]?.id || vr2262DocId + 1;
  }
  
  // VR-2262 test sections based on the manual verification
  const vr2262Sections = [
    {
      sectionId: 'vr2262_sink_mark',
      title: 'Sink Mark',
      scrapCode: null,
      pageReference: '4',
      application: 'All Hubbed Catheters, All Other Products',
      issue: 'Minor sink mark at taper or hub wing.',
      standard: 'Smooth and uniform surface of molded taper from proximal end of shaft to luer fitting. Smooth and uniform surface of hub wing from proximal to distal end of hub.',
      minimumAcceptable: 'Minor height variation at taper caused by a sink mark, which can appear during contraction of the Grilamid, on the inner or outer surface of the hub.',
      rationale: 'Visual hub irregularities that do not compromise lead-in function are purely cosmetic and will not interfere with the insertion or mobility of another device.',
      acceptImages: JSON.stringify([{src: 'vr2262_sink_mark_accept1.jpg', alt: 'Acceptable sink mark', label: 'ACCEPT - Sink Mark'}]),
      rejectImages: null
    },
    {
      sectionId: 'vr2262_scratch_on_hub',
      title: 'Scratch on Hub',
      scrapCode: null,
      pageReference: '4',
      application: 'All Hubbed Catheters, All Other Products',
      issue: 'Minor height variation (scratch) on hub wing.',
      standard: 'Smooth and uniform surface of hub wings.',
      rationale: 'Visual hub wing irregularities are purely cosmetic and will not affect the function of the catheter.',
      acceptImages: JSON.stringify([{src: 'vr2262_scratch_accept1.jpg', alt: 'Acceptable scratch', label: 'ACCEPT - Scratch on Hub'}]),
      rejectImages: null
    },
    {
      sectionId: 'vr2262_dilator_hub_crack',
      title: 'Dilator Hub Crack',
      scrapCode: '302',
      pageReference: '6',
      application: 'Dilator with Molded Hub',
      issue: 'Crack on hub.',
      standard: 'No crack on hub.',
      rationale: 'Crack on hub is a sign of an incomplete molding that could result in hub-air aspiration failure.',
      acceptImages: null,
      rejectImages: JSON.stringify([{src: 'vr2262_dilator_crack_reject1.jpg', alt: 'Hub crack', label: 'REJECT - Dilator Hub Crack'}])
    },
    {
      sectionId: 'vr2262_catheter_shaft_not_visible',
      title: 'Catheter Shaft not Visible in Hub',
      scrapCode: '304',
      pageReference: '9',
      application: 'All Hubbed Catheters',
      issue: 'Proximal end of catheter shaft is not visible in hub.',
      standard: 'Proximal end of catheter shaft is visible in hub.',
      rationale: 'Physicians need to see the proximal end of the catheter shaft when they insert another device.',
      acceptImages: null,
      rejectImages: JSON.stringify([{src: 'vr2262_shaft_not_visible_reject1.jpg', alt: 'Shaft not visible', label: 'REJECT - Catheter Shaft not Visible in Hub'}])
    },
    {
      sectionId: 'vr2262_void_in_hub',
      title: 'Bubble (Void) in Hub',
      scrapCode: '307',
      pageReference: '10',
      application: 'All Hubbed Catheters',
      issue: 'Void (bubble) in hub wing, or along hubbed catheter shaft.',
      standard: 'No voids/bubbles present in hub wings and within 0.5 mm distal of the fluid path and catheter junction',
      minimumAcceptable: 'Voids visible in the hub shall not exceed 0.6 mm2 for each individual bubble as per TAPPI chart.',
      rationale: 'While the voids are not a bioburden issue, they are a visual defect, so they should be small and limited in number.',
      acceptImages: JSON.stringify([
        {src: 'vr2262_void_accept1.jpg', alt: 'Small acceptable void', label: 'ACCEPT - Small Void in Hub'},
        {src: 'vr2262_void_accept2.jpg', alt: 'Another acceptable void', label: 'ACCEPT - Small Void in Hub'},
        {src: 'vr2262_void_accept3.jpg', alt: 'Third acceptable void', label: 'ACCEPT - Small Void in Hub'}
      ]),
      rejectImages: JSON.stringify([
        {src: 'vr2262_void_reject1.jpg', alt: 'Large unacceptable void', label: 'REJECT - Large Void in Hub'},
        {src: 'vr2262_void_reject2.jpg', alt: 'Irregular shaped void', label: 'REJECT - Irregular Void in Hub'},
        {src: 'vr2262_void_reject3.jpg', alt: 'Multiple large voids', label: 'REJECT - Multiple Large Voids'},
        {src: 'vr2262_void_reject4.jpg', alt: 'Void in critical area', label: 'REJECT - Void in Critical Area'}
      ])
    },
    {
      sectionId: 'vr2262_flash',
      title: 'Flash',
      scrapCode: '308',
      pageReference: '12',
      application: 'All Hubbed Catheters',
      issue: 'Flash present on catheter hub.',
      standard: 'No flash present on catheter hub.',
      rationale: 'Flash must be firmly attached and not create a sharp edge that can snag on a glove during use.',
      acceptImages: JSON.stringify([{src: 'vr2262_flash_accept1.jpg', alt: 'Acceptable flash', label: 'ACCEPT - Firmly Attached Flash'}]),
      rejectImages: JSON.stringify([{src: 'vr2262_flash_reject1.jpg', alt: 'Sharp edge flash', label: 'REJECT - Sharp Edge Flash'}])
    },
    {
      sectionId: 'vr2262_particulate_in_hub',
      title: 'Particulate in Hub',
      scrapCode: '309',
      pageReference: '12',
      application: 'All Hubbed Catheters',
      issue: 'Fibrous or solid particulate not fully embedded in catheter hub.',
      standard: 'No exposed particulate in catheter hub.',
      rationale: 'Exposed particulate in the hub presents a risk of being dislodged and of contact with tissue or fluids during catheter usage.',
      acceptImages: JSON.stringify([{src: 'vr2262_particulate_accept1.jpg', alt: 'Embedded particulate', label: 'ACCEPT - Fully Embedded Particulate'}]),
      rejectImages: JSON.stringify([{src: 'vr2262_particulate_reject1.jpg', alt: 'Exposed particulate', label: 'REJECT - Exposed Particulate'}])
    }
  ];
  
  // VR-29053 test sections
  const vr29053Sections = [
    {
      sectionId: 'vr29053_hub_crack',
      title: 'Hub Crack',
      scrapCode: '302',
      pageReference: '4',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Cracking/crazing of the hub.',
      standard: 'No cracking/crazing of the hub.',
      rationale: 'Cracking/crazing may impact Hub Aspiration.',
      acceptImages: null,
      rejectImages: JSON.stringify([{src: 'vr29053_hub_crack_reject1.jpg', alt: 'Hub crack', label: 'REJECT - Hub Crack'}])
    },
    {
      sectionId: 'vr29053_taper_shape_compromised',
      title: 'Taper Shape Compromised',
      scrapCode: '306',
      pageReference: '4',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Molding irregularities that compromise the contour of the hub taper.',
      standard: 'Smooth transition of molded taper to catheter shaft.',
      rationale: 'Taper contour defects that compromise the lead-in function may interfere with the insertion and/or mobility of an additional device.',
      acceptImages: JSON.stringify([{src: 'vr29053_taper_accept1.jpg', alt: 'Slight irregularity', label: 'ACCEPT - Slight Taper Irregularity'}]),
      rejectImages: JSON.stringify([{src: 'vr29053_taper_reject1.jpg', alt: 'Compromised taper', label: 'REJECT - Compromised Taper Shape'}])
    },
    {
      sectionId: 'vr29053_void_in_hub',
      title: 'Void in Hub',
      scrapCode: '307',
      pageReference: '5',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Voids in hub.',
      standard: 'No voids present in hub.',
      minimumAcceptable: 'Voids in hub wing or taper region shall not exceed 0.6 mm2 per TAPPI chart.',
      rationale: 'Large voids in the taper that compromise the lead-in function may interfere with the insertion and/or mobility of an additional device.',
      acceptImages: JSON.stringify([{src: 'vr29053_void_accept1.jpg', alt: 'Small void', label: 'ACCEPT - Small Void in Hub'}]),
      rejectImages: JSON.stringify([{src: 'vr29053_void_reject1.jpg', alt: 'Large void', label: 'REJECT - Large Void in Hub'}])
    },
    {
      sectionId: 'vr29053_particulate_in_hub',
      title: 'Particulate in Hub',
      scrapCode: '309',
      pageReference: '6',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Fibrous or solid particulate not fully embedded in the hub.',
      standard: 'No exposed particulate in the hub.',
      rationale: 'Exposed particulate in the hub presents a risk of being dislodged and of contact with tissue or fluids during catheter usage.',
      acceptImages: JSON.stringify([{src: 'vr29053_particulate_accept1.jpg', alt: 'Embedded particulate', label: 'ACCEPT - Embedded Particulate'}]),
      rejectImages: JSON.stringify([{src: 'vr29053_particulate_reject1.jpg', alt: 'Exposed particulate', label: 'REJECT - Exposed Particulate'}])
    },
    {
      sectionId: 'vr29053_bubbles_in_glue',
      title: 'Bubbles in Glue',
      scrapCode: '316',
      pageReference: '8',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Bubble(s) in the glue along the catheter shaft within the hub.',
      standard: 'No bubble(s) in the glue along the catheter shaft within the hub.',
      minimumAcceptable: 'Bubbles along the catheter shaft within the hub that are not clearly and immediately visible with the unaided eye at 18".',
      rationale: 'Bubbles in glue are a visual defect and can give the appearance of embedded particulate when seen with the unaided eye.',
      acceptImages: JSON.stringify([{src: 'vr29053_bubbles_accept1.jpg', alt: 'Small bubbles', label: 'ACCEPT - Small Bubbles in Glue'}]),
      rejectImages: JSON.stringify([{src: 'vr29053_bubbles_reject1.jpg', alt: 'Large visible bubbles', label: 'REJECT - Large Visible Bubbles'}])
    },
    {
      sectionId: 'vr29053_incomplete_glue',
      title: 'Incomplete Glue',
      scrapCode: '317',
      pageReference: '9',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Glue is missing from the proximal end of the catheter shaft within the hub.',
      standard: 'Glue covers the entire section of catheter shaft visible in the hub.',
      minimumAcceptable: 'Incomplete glue at the proximal end is acceptable if the length of the unglued section is 1mm or less.',
      rationale: 'Incomplete glue at the proximal end of the catheter shaft may impact Hub/Shaft Tensile strength or Hub Aspiration.',
      acceptImages: JSON.stringify([{src: 'vr29053_glue_accept1.jpg', alt: 'Minor incomplete glue', label: 'ACCEPT - Minor Incomplete Glue'}]),
      rejectImages: JSON.stringify([{src: 'vr29053_glue_reject1.jpg', alt: 'Major incomplete glue', label: 'REJECT - Major Incomplete Glue'}])
    },
    {
      sectionId: 'vr29053_glue_in_hub_taper',
      title: 'Glue in Hub Taper',
      scrapCode: '319',
      pageReference: '10',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Glue from hub attachment is present inside the hub taper.',
      standard: 'No glue is present inside the hub taper.',
      rationale: 'Glue in the hub taper may compromise the lead-in function of the taper.',
      acceptImages: null,
      rejectImages: JSON.stringify([{src: 'vr29053_glue_taper_reject1.jpg', alt: 'Glue in taper', label: 'REJECT - Glue in Hub Taper'}])
    },
    {
      sectionId: 'vr29053_hub_surface_defect',
      title: 'Hub Surface Defect',
      scrapCode: '320',
      pageReference: '11',
      application: 'All Penumbra catheters with glue on hubs',
      issue: 'Irregular surface on the hub.',
      standard: 'Hub surface is smooth and uniform with no visual anomalies.',
      rationale: 'Surface irregularities within 2mm proximal to the start of the taper may be more visible to the user.',
      acceptImages: JSON.stringify([{src: 'vr29053_surface_accept1.jpg', alt: 'Minor surface defect', label: 'ACCEPT - Minor Surface Defect'}]),
      rejectImages: JSON.stringify([{src: 'vr29053_surface_reject1.jpg', alt: 'Major surface defect', label: 'REJECT - Major Surface Defect'}])
    }
  ];
  
  // Insert VR-2262 sections
  let insertedVR2262 = 0;
  for (const section of vr2262Sections) {
    try {
      await db.insert(vrSections).values({
        documentId: vr2262DocId,
        sectionId: section.sectionId,
        title: section.title,
        scrapCode: section.scrapCode,
        pageReference: section.pageReference,
        application: section.application,
        issue: section.issue,
        standard: section.standard,
        minimumAcceptable: section.minimumAcceptable,
        rationale: section.rationale,
        acceptImages: section.acceptImages,
        rejectImages: section.rejectImages
      });
      insertedVR2262++;
    } catch (error: any) {
      if (error.code !== '23505') { // Ignore unique constraint violations
        console.error(`Failed to insert ${section.sectionId}:`, error.message);
      }
    }
  }
  
  // Insert VR-29053 sections
  let insertedVR29053 = 0;
  for (const section of vr29053Sections) {
    try {
      await db.insert(vrSections).values({
        documentId: vr29053DocId,
        sectionId: section.sectionId,
        title: section.title,
        scrapCode: section.scrapCode,
        pageReference: section.pageReference,
        application: section.application,
        issue: section.issue,
        standard: section.standard,
        minimumAcceptable: section.minimumAcceptable,
        rationale: section.rationale,
        acceptImages: section.acceptImages,
        rejectImages: section.rejectImages
      });
      insertedVR29053++;
    } catch (error: any) {
      if (error.code !== '23505') {
        console.error(`Failed to insert ${section.sectionId}:`, error.message);
      }
    }
  }
  
  console.log(`✅ Inserted ${insertedVR2262} VR-2262 sections`);
  console.log(`✅ Inserted ${insertedVR29053} VR-29053 sections`);
  console.log('\n🎉 Missing VR sections loaded successfully!');
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  loadMissingVRSections().catch(console.error);
}

export { loadMissingVRSections };