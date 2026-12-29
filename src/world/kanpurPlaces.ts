/*
 Kanpur's known places: where each stands (latitude, longitude: OpenStreetMap), what kind of thing it is, how big, and
 its colours (from photographs on Wikimedia Commons and descriptions on Wikipedia). cityLandmarks.ts builds them.
 Real places keep their real names; nothing here is a shop or a brand.
*/
export interface Place {
  id: string; name: string; hi?: string;
  lat: number; lon: number;
  kind: 'temple' | 'stadium' | 'station' | 'mill' | 'church' | 'tower' | 'mall' | 'gate' | 'hall' | 'mosque' | 'ghat' | 'terminal' | 'power' | 'depot' | 'park' | 'fun' | 'block';
  /** across the front, front to back, the body's height, the tallest point (m) */
  w: number; d: number; h: number; top?: number;
  /** the walls, the trim, the roofs or the accent */
  col: [string, string?, string?];
  /** how many spires (a temple); 0: no dome (a hall) */
  n?: number;
  /** open ground kept clear before it (m) */
  yard?: number;
  /** the compass bearing its front faces (0 north, 90 east); left out: the nearest road (a ghat: the water) */
  face?: number;
  /** parts of the city where a story has built its own version of this place */
  skip?: string[];
}

export const PLACES: Place[] = [
  // ---- temples
  { id: 'jk_temple', name: 'JK Temple', hi: 'जे. के. मंदिर', lat: 26.47355, lon: 80.30533, kind: 'temple', w: 38, d: 58, h: 11, top: 34, col: ['#efe9dc', '#e3dccd'], n: 5, yard: 30, skip: ['kanpur_grid_s1_w1', 'kanpur_grid_n0_w1'] },
  { id: 'iskcon', name: 'ISKCON Kanpur', hi: 'इस्कॉन मंदिर कानपुर', lat: 26.52705, lon: 80.27806, kind: 'temple', w: 56, d: 66, h: 13, top: 35, col: ['#f3ece0', '#b5533f'], n: 3, yard: 30, skip: ['bithoor_15'] },
  { id: 'anandeshwar', name: 'Baba Anandeshwar Temple', hi: 'बाबा आनंदेश्वर मंदिर', lat: 26.48746, lon: 80.343, kind: 'temple', w: 30, d: 36, h: 8, top: 22, col: ['#f1ede4', '#e8862a'], n: 3, yard: 8, skip: ['kanpur_grid_n1_e2'] },
  { id: 'panki_hanuman', name: 'Panki Panchmukhi Hanuman Mandir', hi: 'पनकी पंचमुखी हनुमान मंदिर', lat: 26.4691, lon: 80.23795, kind: 'temple', w: 30, d: 32, h: 8, top: 20, col: ['#f3efe6', '#e8792b'], n: 2, yard: 12, skip: ['panki_10'] },
  { id: 'valmiki_ashram', name: 'Valmiki Ashram', hi: 'वाल्मीकि आश्रम, बिठूर', lat: 26.609, lon: 80.273, kind: 'temple', w: 30, d: 26, h: 6, top: 18, col: ['#c9d3dc', '#e9d9a8'], n: 1, yard: 10, skip: ['kanpur_grid_n12_w4'] },
  // ---- the cricket ground
  { id: 'green_park', name: 'Green Park Stadium', hi: 'ग्रीन पार्क स्टेडियम', lat: 26.48209, lon: 80.34775, kind: 'stadium', w: 224, d: 220, h: 18, top: 45, col: ['#cfcac0', '#2f6fb0', '#9fb4c2'], yard: 6, skip: ['kidwai_nagar_2', 'kidwai_nagar_3'] },
  // ---- the railway, the buses, the airport
  { id: 'kanpur_central', name: 'Kanpur Central', hi: 'कानपुर सेंट्रल', lat: 26.45338, lon: 80.35148, kind: 'station', w: 186, d: 22, h: 12, top: 24, col: ['#b53a30', '#f1ead8', '#efe6cf'], yard: 24, face: 150, skip: ['kidwai_nagar_13'] },
  { id: 'jhakarkati', name: 'Jhakarkati Bus Station', hi: 'झकरकटी बस अड्डा', lat: 26.45042, lon: 80.34022, kind: 'depot', w: 150, d: 90, h: 8, col: ['#ead9a0', '#8f8a80', '#b5281c'], skip: ['kidwai_nagar_17'] },
  { id: 'airport', name: 'Kanpur Airport', hi: 'कानपुर हवाई अड्डा', lat: 26.39993, lon: 80.42721, kind: 'terminal', w: 143, d: 60, h: 12, col: ['#ece4d0', '#f4f1e8', '#1f4f8f'], yard: 30, skip: ['kanpur_grid_s7_e9'] },
  // ---- the mills and the power house
  { id: 'lal_imli', name: 'Lal Imli', hi: 'लाल इमली', lat: 26.4774, lon: 80.3392, kind: 'mill', w: 160, d: 130, h: 15, top: 40, col: ['#a23b2a', '#d8cdb8', '#4a4f57'], skip: ['kidwai_nagar_2'] },   // (in its own part it is built from references: lalImli.ts)
  { id: 'panki_thermal', name: 'Panki Thermal Power Station', hi: 'पनकी ताप विद्युत गृह', lat: 26.47651, lon: 80.24009, kind: 'power', w: 320, d: 240, h: 40, top: 200, col: ['#bdb9b0', '#8f959a'], skip: ['panki_7', 'panki_8', 'panki_10', 'panki_11'] },
  // ---- churches, a tomb
  { id: 'memorial_church', name: 'Kanpur Memorial Church', hi: 'कानपुर मेमोरियल चर्च', lat: 26.45061, lon: 80.36926, kind: 'church', w: 28, d: 47, h: 16, top: 38, col: ['#b0472f', '#d8c59a', '#8a4a38'], yard: 22, skip: ['kanpur_grid_s3_e4'] },
  { id: 'christ_church', name: 'Christ Church', hi: 'क्राइस्ट चर्च', lat: 26.47151, lon: 80.35341, kind: 'church', w: 18, d: 34, h: 10, top: 24, col: ['#e2d6b8', '#f3eee0', '#8a4a38'], yard: 10, skip: ['kidwai_nagar_7'] },
  { id: 'jajmau_dargah', name: 'Makhdoom Shah Ala Dargah', hi: 'मखदूम शाह आला दरगाह', lat: 26.43192, lon: 80.41011, kind: 'mosque', w: 26, d: 30, h: 7, top: 20, col: ['#f1efe9', '#e3ded0', '#2e7d4f'], yard: 8, skip: ['shuklaganj_20'] },
  // ---- the clock tower in its crossing
  { id: 'ghanta_ghar', name: 'Ghanta Ghar', hi: 'घंटाघर', lat: 26.45723, lon: 80.34986, kind: 'tower', w: 6, d: 6, h: 30, top: 30, col: ['#e3c56a', '#f6f1df', '#8c4a3a'], skip: ['kidwai_nagar_13'] },
  // ---- halls, hospitals, colleges
  { id: 'kem_hall', name: 'Kanpur Sangrahalaya', hi: 'कानपुर संग्रहालय', lat: 26.46689, lon: 80.36198, kind: 'hall', w: 64, d: 30, h: 11, top: 24, col: ['#e9dcae', '#f6f1df', '#b9ad98'], yard: 16, skip: ['kidwai_nagar_8'] },
  { id: 'csa', name: 'CSA University', hi: 'चन्द्र शेखर आजाद कृषि विश्वविद्यालय', lat: 26.49014, lon: 80.30111, kind: 'hall', w: 44, d: 26, h: 10, top: 22, col: ['#cdb690', '#dccaa8', '#cdb690'], yard: 20, skip: ['kanpur_grid_n1_w1'] },
  { id: 'kamla_retreat', name: 'Kamla Retreat', hi: 'कमला रिट्रीट', lat: 26.4875, lon: 80.322, kind: 'hall', w: 40, d: 24, h: 8, col: ['#efe9da', '#ffffff', '#b9ad98'], n: 0, yard: 24 },
  { id: 'hbtu', name: 'HBTU', hi: 'हरकोर्ट बटलर प्राविधिक विश्वविद्यालय', lat: 26.49352, lon: 80.30748, kind: 'block', w: 90, d: 25, h: 11, col: ['#efe2a0', '#ffffff', '#7a2e2a'], yard: 30, skip: ['kanpur_grid_n1_w1'] },
  { id: 'llr', name: 'LLR Hospital (Hallet)', hi: 'लाला लाजपत राय अस्पताल', lat: 26.47812, lon: 80.31143, kind: 'block', w: 96, d: 34, h: 14, col: ['#e3d5b8', '#b9532f', '#8c1d18'], yard: 14, skip: ['kanpur_grid_n0_w1'] },
  { id: 'iit_library', name: 'P. K. Kelkar Library', hi: 'पी. के. केलकर पुस्तकालय', lat: 26.5124, lon: 80.23376, kind: 'block', w: 63, d: 44, h: 17, col: ['#a8513a', '#b5b0a5', '#3a3f45'], yard: 16, skip: ['kanpur_grid_n3_w7'] },
  // ---- gates
  { id: 'gsvm_gate', name: 'G.S.V.M. Medical College', hi: 'गणेश शंकर विद्यार्थी स्मारक चिकित्सा महाविद्यालय', lat: 26.48102, lon: 80.30753, kind: 'gate', w: 14, d: 3, h: 8, col: ['#cdbb9c', '#e3d9c4', '#2c4fa3'], skip: ['kanpur_grid_n0_w1'] },
  { id: 'csjm_gate', name: 'CSJM University', hi: 'छत्रपति शाहू जी महाराज विश्वविद्यालय', lat: 26.4972, lon: 80.2668, kind: 'gate', w: 16, d: 3, h: 8, col: ['#ece7da', '#8c2f2a', '#7a1f1f'], face: 180, skip: ['armapur_3'] },
  { id: 'iit_gate', name: 'IIT Kanpur', hi: 'भारतीय प्रौद्योगिकी संस्थान कानपुर', lat: 26.5104, lon: 80.2462, kind: 'gate', w: 18, d: 3, h: 7, col: ['#a9503a', '#b9b4a8', '#1c3f6e'], skip: ['kanpur_grid_n3_w6'] },
  { id: 'zoo_gate', name: 'Kanpur Zoological Park', hi: 'कानपुर प्राणी उद्यान', lat: 26.5005, lon: 80.304, kind: 'gate', w: 14, d: 3, h: 7, col: ['#e9e2c8', '#3f7a45', '#2d5a2b'], skip: ['kanpur_grid_n2_w1'] },
  // ---- malls
  { id: 'z_square', name: 'Z Square Mall', hi: 'ज़ेड स्क्वायर मॉल', lat: 26.47338, lon: 80.35273, kind: 'mall', w: 120, d: 100, h: 28, col: ['#d9d6cf', '#8f9499', '#c2262d'], yard: 12, skip: ['kidwai_nagar_7', 'kidwai_nagar_3'] },
  { id: 'rave_moti', name: 'Rave@Moti', hi: 'रेव @ मोती', lat: 26.48152, lon: 80.30003, kind: 'mall', w: 100, d: 86, h: 22, col: ['#e9e6dc', '#8f9499', '#c2262d'], yard: 16, skip: ['kanpur_grid_n0_w1', 'armapur_12'] },
  { id: 'rave3', name: 'Rave 3', hi: 'रेव 3', lat: 26.49188, lon: 80.32778, kind: 'mall', w: 62, d: 50, h: 22, col: ['#d6d2c8', '#8f9499', '#b3202a'], yard: 12, skip: ['kanpur_grid_n1_e1'] },
  // ---- parks, the fun park
  { id: 'phool_bagh', name: 'Phool Bagh', hi: 'फूल बाग', lat: 26.46724, lon: 80.36078, kind: 'park', w: 110, d: 110, h: 6, col: ['#cfc3a8', '#e9e2d0', '#a8402f'], skip: ['kidwai_nagar_8'] },
  { id: 'nana_rao_park', name: 'Nana Rao Park', hi: 'नाना राव पार्क', lat: 26.47184, lon: 80.36121, kind: 'park', w: 130, d: 130, h: 6, col: ['#cfc3a8', '#e9e2d0', '#a8402f'], skip: ['kidwai_nagar_8'] },
  { id: 'nana_rao_smarak', name: 'Nana Rao Peshwa Smarak Park', hi: 'नाना राव पेशवा स्मारक पार्क', lat: 26.61146, lon: 80.2697, kind: 'park', w: 120, d: 120, h: 6, col: ['#d9c3a5', '#e9e2d0', '#d9a79a'], skip: ['kanpur_grid_n12_w4'] },
  { id: 'blue_world', name: 'Blue World', hi: 'ब्लू वर्ल्ड', lat: 26.57073, lon: 80.2382, kind: 'fun', w: 60, d: 90, h: 9, top: 30, col: ['#f2efe6', '#2f7fd0', '#c0392b'], skip: ['kanpur_grid_n8_w7'] },
  // ---- the ghats (+z is the river)
  { id: 'sarsaiya_ghat', name: 'Sarsaiya Ghat', hi: 'सरसैया घाट', lat: 26.47892, lon: 80.35897, kind: 'ghat', w: 120, d: 36, h: 8, col: ['#b9b4a8', '#cfc9bb', '#e8862a'], skip: ['kidwai_nagar_3'] },
  { id: 'massacre_ghat', name: 'Satti Chaura Ghat', hi: 'सत्ती चौरा घाट', lat: 26.45876, lon: 80.38092, kind: 'ghat', w: 44, d: 30, h: 7, col: ['#cfc9bb', '#e9e4d6', '#e9e4d6'], face: 45, skip: ['kanpur_grid_s2_e5'] },
  { id: 'brahmavart_ghat', name: 'Brahmavart Ghat', hi: 'ब्रह्मावर्त घाट, बिठूर', lat: 26.615, lon: 80.2752, kind: 'ghat', w: 120, d: 40, h: 8, col: ['#d9d2c4', '#f1efe9', '#8fc3e0'], skip: ['kanpur_grid_n12_w4'] },
];
