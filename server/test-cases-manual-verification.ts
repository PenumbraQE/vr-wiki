/**
 * COMPREHENSIVE VR IMAGE-TO-DEFECT TEST CASES
 * 
 * Manual verification of actual VR document structure for test-driven development
 * Each test case represents the GROUND TRUTH from actual Word documents
 */

interface TestCase {
  sectionId: string;
  vrDocument: string;
  pageNumber: number;
  title: string;
  scrapCode: string | null;
  application: string;
  issue: string;
  standard: string;
  minimumAcceptable?: string;
  rationale?: string;
  expectedAcceptImages: number;
  expectedRejectImages: number;
  acceptRejectPattern: 'ACCEPT_ONLY' | 'REJECT_ONLY' | 'BOTH_ACCEPT_REJECT' | 'MULTIPLE_SECTIONS';
  imageLocations: string;
  specialNotes?: string;
}

/**
 * VR-2261 Test Cases - 3 manually verified sections
 */
export const VR2261_TEST_CASES: TestCase[] = [
  {
    // TEST CASE 1: VR-2261 - ACCEPT only example
    sectionId: 'na-excess-material-on-catheter-tip-p13',
    vrDocument: 'VR-2261',
    pageNumber: 13,
    title: 'Excess Material On Catheter Tip',
    scrapCode: null,
    application: 'Select Catheter (SA-1804/8927/7215-XX/1805-XX/3663-XX/7000-XX/16584-XX/22215-XX/28682-XX/21610-XX)',
    issue: 'The catheter tip has extra material which creates a frayed appearance. This excess material is fully attached to the tip and is not loosely hanging.',
    standard: 'A smooth tip that does not have excess material attached to it.',
    rationale: 'The excess material at the catheter tip is a result of the tip forming step during the vendor\'s manufacturing process. This excess material does not affect safety of the catheter or its compatibility with other devices.',
    expectedAcceptImages: 3,
    expectedRejectImages: 0,
    acceptRejectPattern: 'ACCEPT_ONLY',
    imageLocations: 'Images are located on page 13, directly under "ACCEPT" header',
    specialNotes: 'Scrap Tracking Code: N/A; ACCEPT - This is an example of what to ACCEPT'
  },
  
  {
    // TEST CASE 2: VR-2261 - Complex multiple sections with BOTH ACCEPT and REJECT
    sectionId: '201-rough-transition-multiple',
    vrDocument: 'VR-2261',
    pageNumber: 15,
    title: 'Rough Transition',
    scrapCode: '201',
    application: 'Multiple Applications with Different Rules',
    issue: 'An area where extrusion junctions were not properly reflowed and the boundary between extrusions is evident.',
    standard: 'Seamless transitions between reflowed extrusions.',
    rationale: 'Complex logic based on specific product applications',
    expectedAcceptImages: 4, // Based on multiple 201 sections
    expectedRejectImages: 1,
    acceptRejectPattern: 'MULTIPLE_SECTIONS',
    imageLocations: 'Pages 15-18 contain FOUR different 201 sections with different accept/reject rules',
    specialNotes: 'CRITICAL: Code 201 appears 4 times with different applications: General REJECT (p15), Neuron MAX ACCEPT (p15), RC 3MAX ACCEPT (p17), Select Catheter ACCEPT/REJECT (p18)'
  },
  
  {
    // TEST CASE 3: VR-2261 - Clear REJECT example
    sectionId: '202-separated-transition-p19',
    vrDocument: 'VR-2261',
    pageNumber: 19,
    title: 'Separated Transition',
    scrapCode: '202',
    application: 'All Catheters',
    issue: 'A gap where extrusion junctions were not properly reflowed, exposing the liner or tie layer of the catheter.',
    standard: 'Seamless transitions between reflowed extrusions.',
    rationale: 'The extrusions were not configured correctly when reflowed. The result is a compromised structure and weakened assembly that will likely affect assembly specifications, such as burst testing.',
    expectedAcceptImages: 0,
    expectedRejectImages: 4,
    acceptRejectPattern: 'REJECT_ONLY',
    imageLocations: 'Images on page 19 under "REJECT" header',
    specialNotes: 'Scrap Tracking Code: 202; REJECT - Clear rejection example'
  }
];

/**
 * VR-2262 Test Cases - 3 manually verified sections
 */
export const VR2262_TEST_CASES: TestCase[] = [
  {
    // TEST CASE 1: VR-2262 - Tabular format with REFERENCE/ACCEPT/REJECT columns
    sectionId: 'vr2262_sink_mark',
    vrDocument: 'VR-2262',
    pageNumber: 4,
    title: 'Sink Mark',
    scrapCode: null,
    application: 'All Hubbed Catheters, All Other Products',
    issue: 'Minor sink mark at taper or hub wing.',
    standard: 'Smooth and uniform surface of molded taper from proximal end of shaft to luer fitting. Smooth and uniform surface of hub wing from proximal to distal end of hub.',
    minimumAcceptable: 'Minor height variation at taper caused by a sink mark, which can appear during contraction of the Grilamid, on the inner or outer surface of the hub. If the defect is on the inner surface, it must not be deep enough to compromise the lead-in function of the taper.',
    rationale: 'Visual hub irregularities that do not compromise lead-in function are purely cosmetic and will not interfere with the insertion or mobility of another device.',
    expectedAcceptImages: 1,
    expectedRejectImages: 0,
    acceptRejectPattern: 'ACCEPT_ONLY',
    imageLocations: 'Table format with REFERENCE/ACCEPT/REJECT columns on page 4',
    specialNotes: 'VR-2262 uses tabular format with three columns for image categorization'
  },
  
  {
    // TEST CASE 2: VR-2262 - Section with specific product exceptions
    sectionId: 'vr2262_void_in_hub',
    vrDocument: 'VR-2262',
    pageNumber: 10,
    title: 'Bubble (Void) in Hub',
    scrapCode: '307',
    application: 'All Hubbed Catheters',
    issue: 'Void (bubble) in hub wing, or along hubbed catheter shaft.',
    standard: 'No voids/bubbles present in hub wings and within 0.5 mm distal of the fluid path and catheter junction',
    minimumAcceptable: 'Voids visible in the hub shall not exceed 0.6 mm2 for each individual bubble as per TAPPI chart. Any instances smaller than 0.3 mm2 are acceptable.',
    rationale: 'While the voids are not a bioburden issue, they are a visual defect, so they should be small and limited in number. Bubbles that are irregularly shaped can give the appearance of embedded particulate when seen with the unaided eye.',
    expectedAcceptImages: 3,
    expectedRejectImages: 4,
    acceptRejectPattern: 'BOTH_ACCEPT_REJECT',
    imageLocations: 'Multiple images across pages 10-11 showing acceptable and unacceptable void sizes',
    specialNotes: 'Complex acceptance criteria based on void size using TAPPI chart measurements'
  },
  
  {
    // TEST CASE 3: VR-2262 - Clear REJECT with detailed specifications
    sectionId: 'vr2262_catheter_shaft_not_visible',
    vrDocument: 'VR-2262',
    pageNumber: 9,
    title: 'Catheter Shaft not Visible in Hub',
    scrapCode: '304',
    application: 'All Hubbed Catheters',
    issue: 'Proximal end of catheter shaft is not visible in hub.',
    standard: 'Proximal end of catheter shaft is visible in hub.',
    rationale: 'Physicians need to see the proximal end of the catheter shaft when they insert another device.',
    expectedAcceptImages: 0,
    expectedRejectImages: 1,
    acceptRejectPattern: 'REJECT_ONLY',
    imageLocations: 'Single image on page 9 showing unacceptable condition',
    specialNotes: 'Note: A catheter shall not be rejected for this issue if its hypotube is not visible in the winged portion of the hub.'
  }
];

/**
 * VR-29053 Test Cases - 3 manually verified sections
 */
export const VR29053_TEST_CASES: TestCase[] = [
  {
    // TEST CASE 1: VR-29053 - Hub crack (clear REJECT)
    sectionId: 'vr29053_hub_crack',
    vrDocument: 'VR-29053',
    pageNumber: 4,
    title: 'Hub Crack',
    scrapCode: '302',
    application: 'All Penumbra catheters with glue on hubs',
    issue: 'Cracking/crazing of the hub.',
    standard: 'No cracking/crazing of the hub.',
    rationale: 'Cracking/crazing may impact Hub Aspiration.',
    expectedAcceptImages: 0,
    expectedRejectImages: 1,
    acceptRejectPattern: 'REJECT_ONLY',
    imageLocations: 'Single REJECT image on page 4',
    specialNotes: 'Minimum Acceptance: No amount of cracking/crazing is acceptable.'
  },
  
  {
    // TEST CASE 2: VR-29053 - Complex acceptance criteria
    sectionId: 'vr29053_void_in_hub',
    vrDocument: 'VR-29053',
    pageNumber: 5,
    title: 'Void in Hub',
    scrapCode: '307',
    application: 'All Penumbra catheters with glue on hubs',
    issue: 'Voids in hub.',
    standard: 'No voids present in hub.',
    minimumAcceptable: 'Voids in hub wing or taper region shall not exceed 0.6 mm2 per TAPPI chart for each individual void. Voids in taper region must not compromise lead-in function of taper.',
    rationale: 'Voids are a visual defect that should be small and limited in number. Large voids in the taper that compromise the lead-in function may interfere with the insertion and/or mobility of an additional device.',
    expectedAcceptImages: 1,
    expectedRejectImages: 1,
    acceptRejectPattern: 'BOTH_ACCEPT_REJECT',
    imageLocations: 'ACCEPT and REJECT images on page 5',
    specialNotes: 'Uses TAPPI chart for void size measurement criteria'
  },
  
  {
    // TEST CASE 3: VR-29053 - Specific glue-related defect
    sectionId: 'vr29053_bubbles_in_glue',
    vrDocument: 'VR-29053',
    pageNumber: 8,
    title: 'Bubbles in Glue',
    scrapCode: '316',
    application: 'All Penumbra catheters with glue on hubs',
    issue: 'Bubble(s) in the glue along the catheter shaft within the hub.',
    standard: 'No bubble(s) in the glue along the catheter shaft within the hub.',
    minimumAcceptable: 'Bubbles along the catheter shaft within the hub that are not clearly and immediately visible with the unaided eye at 18".',
    rationale: 'Bubbles in glue are a visual defect and can give the appearance of embedded particulate when seen with the unaided eye.',
    expectedAcceptImages: 1,
    expectedRejectImages: 1,
    acceptRejectPattern: 'BOTH_ACCEPT_REJECT',
    imageLocations: 'ACCEPT and REJECT images on page 8, with UV light verification note',
    specialNotes: 'Note: UV light may be used to confirm bubbles are missing glue. Glue will show up as pink under UV light.'
  }
];

/**
 * Validation function to verify extraction against test cases
 */
export function validateExtraction(extractedData: any, testCases: TestCase[]): void {
  console.log('\n🔍 VALIDATING EXTRACTION AGAINST MANUAL TEST CASES...\n');
  
  let passedTests = 0;
  let failedTests = 0;
  
  for (const testCase of testCases) {
    console.log(`\n--- Testing: ${testCase.sectionId} ---`);
    
    const extracted = extractedData.sections[testCase.sectionId];
    if (!extracted) {
      console.log(`❌ FAIL: Section ${testCase.sectionId} not found in extraction`);
      failedTests++;
      continue;
    }
    
    // Validate basic information
    const titleMatch = extracted.title.toLowerCase().includes(testCase.title.toLowerCase());
    const scrapCodeMatch = extracted.scrap_code === testCase.scrapCode;
    
    // Count actual images
    const actualAcceptImages = extracted.images?.filter((img: any) => 
      (img.label || '').toUpperCase().includes('ACCEPT')
    ).length || 0;
    
    const actualRejectImages = extracted.images?.filter((img: any) => 
      (img.label || '').toUpperCase().includes('REJECT')
    ).length || 0;
    
    const totalImages = extracted.images?.length || 0;
    
    console.log(`  Title Match: ${titleMatch ? '✅' : '❌'} (Expected: "${testCase.title}", Got: "${extracted.title}")`);
    console.log(`  Scrap Code Match: ${scrapCodeMatch ? '✅' : '❌'} (Expected: "${testCase.scrapCode}", Got: "${extracted.scrap_code}")`);
    console.log(`  Image Counts: Expected ${testCase.expectedAcceptImages} ACCEPT, ${testCase.expectedRejectImages} REJECT`);
    console.log(`  Actual Counts: ${actualAcceptImages} ACCEPT, ${actualRejectImages} REJECT (Total: ${totalImages})`);
    
    const imageCountMatch = (actualAcceptImages === testCase.expectedAcceptImages) && 
                           (actualRejectImages === testCase.expectedRejectImages);
    
    if (titleMatch && scrapCodeMatch && imageCountMatch) {
      console.log(`  ✅ PASS: All criteria met`);
      passedTests++;
    } else {
      console.log(`  ❌ FAIL: Criteria not met`);
      failedTests++;
    }
    
    if (testCase.specialNotes) {
      console.log(`  📝 Note: ${testCase.specialNotes}`);
    }
  }
  
  console.log(`\n📊 VALIDATION SUMMARY:`);
  console.log(`✅ Passed: ${passedTests}`);
  console.log(`❌ Failed: ${failedTests}`);
  console.log(`📈 Success Rate: ${Math.round((passedTests / (passedTests + failedTests)) * 100)}%`);
}

export const ALL_TEST_CASES = [
  ...VR2261_TEST_CASES,
  ...VR2262_TEST_CASES,
  ...VR29053_TEST_CASES
];