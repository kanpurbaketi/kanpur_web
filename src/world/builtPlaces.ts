/*
 The places of Kanpur that are built in the game (the temples, parks, stations, colleges and the rest, each in
 its own file in this folder), for the map: where each stands, so that a click on it there, or in menu → Places,
 takes Lallan to it (the user's note of 2026-12-31). x, z are metres in its own part of the city, lat, lon the same
 point on the globe: the middle of what the place draws, as the game itself reports it (in development, with
 ?debug, window.__built() lists every built place of the loaded part with its extent; main.ts). He arrives on the
 road nearest that point.
*/
export interface BuiltPlace { id: string; name: string; hi: string; area: string; x: number; z: number; lat: number; lon: number }

export const BUILT_PLACES: BuiltPlace[] = [
  { id: 'mill', name: 'Lal Imli Mill', hi: 'लाल इमली मिल', area: 'kidwai_nagar_2', x: -253.7, z: 131.8, lat: 26.477908, lon: 80.339354 },
  { id: 'jk', name: 'JK Temple', hi: 'जे. के. मंदिर', area: 'kanpur_grid_s1_w1', x: 21.5, z: -583.0, lat: 26.473374, lon: 80.306116 },
  { id: 'greenPark', name: 'Green Park Stadium', hi: 'ग्रीन पार्क स्टेडियम', area: 'kidwai_nagar_2', x: 572.9, z: -331.6, lat: 26.4821, lon: 80.347649 },
  { id: 'christ', name: 'Christ Church', hi: 'क्राइस्ट चर्च', area: 'kidwai_nagar_7', x: -37.7, z: -369.6, lat: 26.471443, lon: 80.353522 },
  { id: 'anand', name: 'Baba Anandeshwar Temple', hi: 'बाबा आनंदेश्वर मंदिर', area: 'kanpur_grid_n1_e2', x: 123.0, z: 282.7, lat: 26.487543, lon: 80.343135 },
  { id: 'sarsaiya', name: 'Sarsaiya Ghat', hi: 'सरसैया घाट', area: 'kidwai_nagar_3', x: 537.5, z: 30.3, lat: 26.478826, lon: 80.359294 },
  { id: 'zsq', name: 'Z Square Mall', hi: 'ज़ेड स्क्वायर मॉल', area: 'kidwai_nagar_7', x: -116.5, z: -578.0, lat: 26.473328, lon: 80.352731 },
  { id: 'nana', name: 'Nana Rao Park', hi: 'नाना राव पार्क', area: 'kidwai_nagar_8', x: -315.1, z: -372.6, lat: 26.47147, lon: 80.362738 },
  { id: 'ghanta', name: 'Ghanta Ghar', hi: 'घंटाघर', area: 'kidwai_nagar_13', x: -446.6, z: -13.0, lat: 26.457218, lon: 80.349419 },
  { id: 'zoo', name: 'Kanpur Zoo', hi: 'कानपुर चिड़ियाघर', area: 'kanpur_grid_n2_w1', x: -247.9, z: 7.4, lat: 26.501033, lon: 80.303411 },
  { id: 'jhak', name: 'Jhakarkati Bus Station', hi: 'झकरकटी बस अड्डा', area: 'kidwai_nagar_17', x: -166.0, z: -482.0, lat: 26.45046, lon: 80.340235 },
  { id: 'gsvm', name: 'G.S.V.M. Medical College', hi: 'जी.एस.वी.एम. मेडिकल कॉलेज', area: 'kanpur_grid_n0_w1', x: 179.4, z: -212.8, lat: 26.481025, lon: 80.3077 },
  { id: 'csa', name: 'CSA University', hi: 'सी.एस.ए. कृषि विश्वविद्यालय', area: 'kanpur_grid_n1_w1', x: -502.9, z: -14.3, lat: 26.49023, lon: 80.300852 },
  { id: 'rave3', name: 'Rave 3', hi: 'रेव 3', area: 'kanpur_grid_n1_e1', x: -211.7, z: -209.4, lat: 26.491994, lon: 80.327775 },
  { id: 'hbtu', name: 'HBTU', hi: 'एच.बी.टी.यू.', area: 'kanpur_grid_n1_w1', x: 153.0, z: -318.9, lat: 26.492985, lon: 80.307435 },
  { id: 'massacre', name: 'Massacre Ghat', hi: 'मैस्कर घाट', area: 'kanpur_grid_s2_e5', x: 351.9, z: -160.1, lat: 26.458548, lon: 80.381431 },
  { id: 'iskcon', name: 'ISKCON Kanpur', hi: 'इस्कॉन मंदिर', area: 'bithoor_15', x: -382.8, z: -437.0, lat: 26.527053, lon: 80.278057 },
  { id: 'panki', name: 'Panki Hanuman Mandir', hi: 'पनकी हनुमान मंदिर', area: 'panki_10', x: 390.7, z: -104.8, lat: 26.469048, lon: 80.237821 },
  { id: 'iitLib', name: 'IIT Kanpur Library', hi: 'आई.आई.टी. पुस्तकालय', area: 'kanpur_grid_n3_w7', x: -25.0, z: -31.4, lat: 26.512384, lon: 80.233649 },
  { id: 'iitGate', name: 'IIT Kanpur Main Gate', hi: 'आई.आई.टी. मुख्य द्वार', area: 'kanpur_grid_n3_w6', x: -5.7, z: 155.2, lat: 26.510696, lon: 80.245843 },
  { id: 'csjm', name: 'CSJM University', hi: 'सी.एस.जे.एम. विश्वविद्यालय', area: 'armapur_3', x: -339.3, z: 401.3, lat: 26.497469, lon: 80.266494 },
  { id: 'jajmau', name: 'Jajmau Dargah', hi: 'जाजमऊ दरगाह', area: 'shuklaganj_20', x: -438.4, z: 322.0, lat: 26.432187, lon: 80.409502 },
  { id: 'llr', name: 'LLR Hospital', hi: 'हैलट अस्पताल', area: 'kanpur_grid_n0_w1', x: 510.8, z: 101.7, lat: 26.47818, lon: 80.311026 },
  { id: 'sanjayVan', name: 'Sanjay Van', hi: 'संजय वन', area: 'kidwai_nagar_23', x: -404.1, z: -529.4, lat: 26.42889, lon: 80.325846 },
  { id: 'gumti', name: 'Gumti No. 5 Market', hi: 'गुमटी नं. 5 बाज़ार', area: 'kidwai_nagar_4', x: -165.7, z: -45.6, lat: 26.468513, lon: 80.316238 },
  { id: 'kamala', name: 'Kamala Nehru Park', hi: 'कमला नेहरू पार्क', area: 'kidwai_nagar_4', x: 314.4, z: -141.6, lat: 26.469381, lon: 80.321055 },
  { id: 'gandhi', name: 'Mahatma Gandhi Park', hi: 'महात्मा गांधी पार्क', area: 'kanpur_grid_s2_e4', x: -225.4, z: 281.3, lat: 26.454555, lon: 80.363639 },
  { id: 'stPat', name: 'St. Patrick\'s Church', hi: 'सेंट पैट्रिक चर्च', area: 'kanpur_grid_s2_e4', x: 484.4, z: 94.3, lat: 26.456247, lon: 80.37076 },
  { id: 'club', name: 'The Cawnpore Club', hi: 'कानपुर क्लब', area: 'kanpur_grid_s2_e4', x: 439.7, z: 492.0, lat: 26.45265, lon: 80.370312 },
  { id: 'memorial', name: 'Kanpur Memorial Church', hi: 'मेमोरियल चर्च', area: 'kanpur_grid_s3_e4', x: 315.6, z: -479.7, lat: 26.45044, lon: 80.369066 },
  { id: 'raveMoti', name: 'Rave@Moti', hi: 'रेव मोती', area: 'kanpur_grid_n0_w1', x: -572.9, z: -265.0, lat: 26.481497, lon: 80.300151 },
  { id: 'pankiPower', name: 'Panki Power Station', hi: 'पनकी पावर हाउस', area: 'panki_7', x: 418.7, z: 344.9, lat: 26.47598, lon: 80.238102 },
  { id: 'brahmavart', name: 'Brahmavart Ghat', hi: 'ब्रह्मावर्त घाट', area: 'kanpur_grid_n12_w4', x: 471.3, z: -396.5, lat: 26.614687, lon: 80.274636 },
  { id: 'smarak', name: 'Nana Rao Peshwa Smarak Park', hi: 'नाना राव पेशवा स्मारक पार्क', area: 'kanpur_grid_n12_w4', x: -16.1, z: -40.3, lat: 26.611464, lon: 80.269738 },
  { id: 'valmiki', name: 'Valmiki Ashram', hi: 'वाल्मीकि आश्रम', area: 'kanpur_grid_n12_w4', x: 319.5, z: 177.4, lat: 26.609495, lon: 80.27311 },
  { id: 'patthar', name: 'Patthar Ghat', hi: 'पत्थर घाट', area: 'kanpur_grid_n12_w4', x: 487.6, z: -291.6, lat: 26.613738, lon: 80.2748 },
  { id: 'airport', name: 'Kanpur Airport', hi: 'कानपुर हवाई अड्डा', area: 'kanpur_grid_s7_e9', x: 148.6, z: 224.5, lat: 26.400069, lon: 80.427391 },
  { id: 'blueWorld', name: 'Blue World', hi: 'ब्लू वर्ल्ड', area: 'kanpur_grid_n8_w7', x: 487.5, z: -407.6, lat: 26.570787, lon: 80.238796 },
  { id: 'naveen', name: 'Naveen Market', hi: 'नवीन मार्केट', area: 'kidwai_nagar_2', x: 472.0, z: 532.2, lat: 26.474286, lon: 80.346637 },
  { id: 'glassTemple', name: 'Jain Glass Temple', hi: 'जैन कांच मंदिर', area: 'kidwai_nagar_7', x: 84.3, z: 360.8, lat: 26.464836, lon: 80.354746 },
  { id: 'kamla', name: 'Kamla Tower', hi: 'कमला टावर', area: 'kidwai_nagar_7', x: 113.0, z: 343.5, lat: 26.464993, lon: 80.355034 },
  { id: 'tapeshwari', name: 'Tapeshwari Devi Mandir', hi: 'तपेश्वरी देवी मंदिर', area: 'kidwai_nagar_7', x: -123.1, z: 400.0, lat: 26.464481, lon: 80.352665 },
  { id: 'dwarka', name: 'Shri Dwarkadhish Mandir', hi: 'श्री द्वारकाधीश मंदिर', area: 'kidwai_nagar_7', x: 142.7, z: 355.3, lat: 26.464885, lon: 80.355332 },
  { id: 'dhruv', name: 'Dhruv Teela', hi: 'ध्रुव टीला', area: 'kanpur_grid_n13_w4', x: 219.0, z: 328.6, lat: 26.619128, lon: 80.272101 },
  { id: 'anwarganj', name: 'Kanpur Anwarganj Station', hi: 'कानपुर अनवरगंज स्टेशन', area: 'kidwai_nagar_11', x: -171.7, z: 134.0, lat: 26.455887, lon: 80.328177 },
  { id: 'buddhaPark', name: 'Gautam Buddha Park', hi: 'गौतम बुद्ध पार्क', area: 'armapur_2', x: 498.4, z: -486.2, lat: 26.505499, lon: 80.262903 },
  { id: 'jail', name: 'District Jail', hi: 'जिला कारागार', area: 'kidwai_nagar_3', x: 262.7, z: 74.2, lat: 26.478429, lon: 80.356536 },
  { id: 'court', name: 'District Court (Kachehri)', hi: 'कचहरी', area: 'kidwai_nagar_3', x: -54.0, z: 384.8, lat: 26.475619, lon: 80.353358 },
  { id: 'kotwali', name: 'Cawnpore Kotwali', hi: 'कोतवाली', area: 'kidwai_nagar_3', x: -124.7, z: 530.5, lat: 26.474301, lon: 80.352648 },
  { id: 'ggs', name: 'Guru Govind Singh Cricket Stadium', hi: 'गुरु गोविंद सिंह क्रिकेट स्टेडियम', area: 'armapur_12', x: -246.2, z: 255.7, lat: 26.476787, lon: 80.291429 },
  { id: 'azadPark', name: 'Chandra Shekhar Azad Park', hi: 'चंद्रशेखर आज़ाद पार्क', area: 'kanpur_grid_n2_w1', x: 76.8, z: -78.1, lat: 26.501807, lon: 80.306671 },
  { id: 'ccCollege', name: 'Christ Church College', hi: 'क्राइस्ट चर्च कॉलेज', area: 'kidwai_nagar_7', x: -121.8, z: -341.4, lat: 26.471188, lon: 80.352677 },
  { id: 'baraDevi', name: 'Bara Devi Mandir', hi: 'बारा देवी मंदिर', area: 'kidwai_nagar_20', x: -432.4, z: -91.1, lat: 26.435924, lon: 80.325562 },
  { id: 'siddhnath', name: 'Baba Siddhnath Mandir', hi: 'बाबा सिद्धनाथ मंदिर', area: 'shuklaganj_20', x: -322.0, z: 415.5, lat: 26.431341, lon: 80.41067 },
  { id: 'centralPark', name: 'Central Park, Shastri Nagar', hi: 'सेंट्रल पार्क, शास्त्री नगर', area: 'armapur_16', x: 208.4, z: -99.0, lat: 26.468996, lon: 80.295992 },
  { id: 'methodist', name: 'Methodist High School', hi: 'मेथोडिस्ट हाई स्कूल', area: 'kidwai_nagar_8', x: -25.1, z: 403.5, lat: 26.46445, lon: 80.365649 },
  { id: 'ursula', name: 'Ursula Horsman Hospital', hi: 'उर्सला अस्पताल', area: 'kidwai_nagar_7', x: -484.4, z: -534.2, lat: 26.472932, lon: 80.349039 },
  { id: 'textile', name: 'Textile Institute (UPTTI)', hi: 'वस्त्र प्रौद्योगिकी संस्थान', area: 'kanpur_grid_n1_e1', x: 508.6, z: 331.7, lat: 26.4871, lon: 80.335005 },
  { id: 'cardio', name: 'LPS Institute of Cardiology', hi: 'हृदय रोग संस्थान', area: 'kanpur_grid_n0_w1', x: -230.8, z: -227.1, lat: 26.481154, lon: 80.303584 },
  { id: 'jkCancer', name: 'J.K. Cancer Institute', hi: 'जे.के. कैंसर संस्थान', area: 'kanpur_grid_n0_w1', x: -293.3, z: -252.0, lat: 26.48138, lon: 80.302957 },
  { id: 'chest', name: 'Dr. Murari Lal Chest Hospital', hi: 'मुरारी लाल चेस्ट अस्पताल', area: 'kanpur_grid_n0_w1', x: -245.0, z: -326.5, lat: 26.482054, lon: 80.303441 },
  { id: 'eyeHosp', name: 'J.L. Rohatgi Eye Hospital', hi: 'रोहतगी नेत्र चिकित्सालय', area: 'kanpur_grid_n0_w1', x: -0.4, z: 68.8, lat: 26.478478, lon: 80.305896 },
  { id: 'pulses', name: 'Indian Institute of Pulses Research', hi: 'भारतीय दलहन अनुसंधान संस्थान', area: 'armapur_6', x: 349.1, z: -356.2, lat: 26.493322, lon: 80.273404 },
  { id: 'iitAcad', name: 'IIT Kanpur Academic Area', hi: 'आई.आई.टी. शैक्षणिक क्षेत्र', area: 'kanpur_grid_n3_w7', x: -74.1, z: -118.1, lat: 26.513168, lon: 80.233157 },
  { id: 'iitHalls', name: 'IIT Kanpur Halls of Residence', hi: 'आई.आई.टी. छात्रावास', area: 'kanpur_grid_n3_w7', x: -380.0, z: 285.0, lat: 26.509522, lon: 80.230086 },
  { id: 'central', name: 'Kanpur Central Station', hi: 'कानपुर सेंट्रल', area: 'kidwai_nagar_13', x: -259, z: 345, lat: 26.453979, lon: 80.351301 },
  { id: 'phool', name: 'Phool Bagh', hi: 'फूल बाग', area: 'kidwai_nagar_8', x: -490.6, z: 97.7, lat: 26.467216, lon: 80.360977 },
  { id: 'jheel', name: 'Moti Jheel', hi: 'मोती झील', area: 'moti_jheel', x: -245.5, z: 324.5, lat: 26.476165, lon: 80.315436 },
  { id: 'japani', name: 'Japani Garden', hi: 'जापानी गार्डन', area: 'moti_jheel', x: -98.6, z: 132.2, lat: 26.477904, lon: 80.316911 },
  { id: 'tulsi', name: 'Tulsi Upvan', hi: 'तुलसी उपवन', area: 'moti_jheel', x: 46.7, z: 172.9, lat: 26.477536, lon: 80.318368 },
];

export function builtPlace(id: string | null): BuiltPlace | null { return BUILT_PLACES.find((p) => p.id === id) ?? null; }

/** the page that puts Lallan at the place: its part of the city, free roam (no stage), the road nearest its middle */
export function visitUrl(p: BuiltPlace): string {
  const u = new URL(location.href);
  for (const k of [...u.searchParams.keys()]) if (k !== 'debug' && k !== 'time') u.searchParams.delete(k);
  u.searchParams.set('area', p.area);
  u.searchParams.set('spawn', `${p.lat},${p.lon}`);
  u.searchParams.set('as', 'lallan');
  u.searchParams.set('to', p.id);
  return u.toString();
}
