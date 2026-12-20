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

const WHITE = '#f1ede4', CREAM = '#e8dcc0', BRICK = '#9a3b2c', STONE = '#cfc3a8';

export const PLACES: Place[] = [
  // ---- temples
  { id: 'jk_temple', name: 'JK Temple', hi: 'जे. के. मंदिर', lat: 26.47356, lon: 80.30536, kind: 'temple', w: 46, d: 58, h: 9, top: 34, col: [WHITE, '#e3dccd'], n: 5, yard: 30 },
  { id: 'iskcon', name: 'ISKCON Temple', hi: 'इस्कॉन मंदिर', lat: 26.52716, lon: 80.27805, kind: 'temple', w: 50, d: 60, h: 10, top: 36, col: ['#f3ece0', '#e7c9b0'], n: 3, yard: 26 },
  { id: 'anandeshwar', name: 'Baba Anandeshwar Temple', hi: 'बाबा आनंदेश्वर मंदिर', lat: 26.48745, lon: 80.34299, kind: 'temple', w: 28, d: 30, h: 7, top: 22, col: ['#ecdcb9', '#c9532f'], n: 3, yard: 8 },
  { id: 'panki_hanuman', name: 'Panki Hanuman Mandir', hi: 'पनकी हनुमान मंदिर', lat: 26.4691, lon: 80.23795, kind: 'temple', w: 26, d: 30, h: 7, top: 21, col: ['#f0e6d0', '#e9842c'], n: 2, yard: 12 },
  // ---- the cricket ground
  { id: 'green_park', name: 'Green Park Stadium', hi: 'ग्रीन पार्क स्टेडियम', lat: 26.48201, lon: 80.34776, kind: 'stadium', w: 186, d: 172, h: 14, top: 52, col: ['#d9d3c4', '#3d7d9c', '#e8e6e0'], yard: 6 },
  // ---- the railway and the buses
  { id: 'kanpur_central', name: 'Kanpur Central', hi: 'कानपुर सेंट्रल', lat: 26.45505, lon: 80.35108, kind: 'station', w: 170, d: 20, h: 12, top: 24, col: [CREAM, '#a5402d', '#a5402d'], yard: 24, face: 330 },
  { id: 'jhakarkati', name: 'Jhakarkati Bus Station', hi: 'झकरकटी बस अड्डा', lat: 26.4504, lon: 80.34046, kind: 'depot', w: 120, d: 70, h: 8, col: ['#d9cfb8', '#8f8a80', '#b5281c'] },
  // ---- the mills and the power house
  { id: 'lal_imli', name: 'Lal Imli', hi: 'लाल इमली', lat: 26.4777, lon: 80.3391, kind: 'mill', w: 150, d: 120, h: 15, top: 40, col: [BRICK, '#d8cdb8', '#6f6a66'] },
  { id: 'panki_thermal', name: 'Panki Thermal Power Station', hi: 'पनकी तापीय विद्युत गृह', lat: 26.47678, lon: 80.23918, kind: 'power', w: 300, d: 220, h: 30, top: 150, col: ['#b9b6ad', '#8f959a'] },
  // ---- churches
  { id: 'memorial_church', name: 'Kanpur Memorial Church', hi: 'कानपुर मेमोरियल चर्च', lat: 26.45079, lon: 80.3693, kind: 'church', w: 26, d: 52, h: 14, top: 40, col: ['#a14a35', '#e6dcc8', '#7d3a2c'], yard: 22 },
  { id: 'christ_church', name: 'Christ Church', hi: 'क्राइस्ट चर्च', lat: 26.47151, lon: 80.35341, kind: 'church', w: 18, d: 34, h: 10, top: 24, col: ['#e2d6b8', '#f3eee0', '#8a4a38'], yard: 10 },
  // ---- halls, hospitals, colleges
  { id: 'kem_hall', name: 'Kanpur Sangrahalaya', hi: 'कानपुर संग्रहालय', lat: 26.46688, lon: 80.36196, kind: 'hall', w: 58, d: 30, h: 13, top: 24, col: ['#ead9a8', '#f4efe2', '#b9b2a2'], yard: 16 },
  { id: 'llr', name: 'LLR Hospital (Hallet)', hi: 'लाला लाजपत राय अस्पताल', lat: 26.47812, lon: 80.31143, kind: 'block', w: 96, d: 34, h: 15, col: ['#e3d5b8', '#b9532f', '#8c1d18'], yard: 14 },
  { id: 'rave3', name: 'Rave 3', hi: 'रेव 3', lat: 26.49188, lon: 80.32778, kind: 'mall', w: 62, d: 50, h: 22, col: ['#d6d2c8', '#8f9499', '#b3202a'], yard: 12 },
  { id: 'z_square', name: 'Z Square Mall', hi: 'ज़ेड स्क्वायर मॉल', lat: 26.47341, lon: 80.35265, kind: 'mall', w: 110, d: 88, h: 26, col: ['#d9d6cf', '#8f9499', '#c2262d'], yard: 12 },
  // ---- parks
  { id: 'phool_bagh', name: 'Phool Bagh', hi: 'फूल बाग', lat: 26.46725, lon: 80.36072, kind: 'park', w: 110, d: 110, h: 6, col: [STONE, '#e9e2d0', '#a8402f'] },
  { id: 'nana_rao_park', name: 'Nana Rao Park', hi: 'नाना राव पार्क', lat: 26.47185, lon: 80.36056, kind: 'park', w: 130, d: 130, h: 6, col: [STONE, '#e9e2d0', '#a8402f'] },
];
