// Plant definition: a balanced-process VCM → PVC complex in the style of the Thai Plastic &
// Chemicals (TPC) Map Ta Phut site. Layout, tags and numbers are illustrative only.
//
// Coordinates: metres, x = east, z = south (toward the default camera), y = up.

export const AREAS = {
  feed: { en: 'Feedstock', th: 'วัตถุดิบ', color: '#8a96a3' },
  edc: { en: 'EDC unit', th: 'หน่วยผลิต EDC', color: '#c98a3b' },
  crack: { en: 'Cracking', th: 'หน่วยแตกตัว', color: '#d0533a' },
  vcm: { en: 'VCM purification', th: 'หน่วยกลั่น VCM', color: '#5b84b0' },
  pvc: { en: 'PVC', th: 'หน่วยผลิต PVC', color: '#6f9a6a' },
  util: { en: 'Utilities', th: 'สาธารณูปโภค', color: '#8f8579' },
}

// "cut" = which interactive cut-away + live physics model opens on click
export const UNITS = [
  {
    id: 'TK-101', kind: 'sphere', area: 'feed', pos: [-47.5, 0, -29], p: { r: 5.4 },
    name: { en: 'Ethylene sphere', th: 'ถังทรงกลมเก็บเอทิลีน' },
    blurb: {
      en: 'Semi-refrigerated storage of ethylene feed (about −35 °C, 16 bar) received by pipeline from the olefins cracker.',
      th: 'เก็บเอทิลีนแบบกึ่งแช่เย็น (ราว −35 °C, 16 bar) ที่รับทางท่อจากโรงงานโอเลฟินส์',
    },
    specs: [['Ø', '10.8 m'], ['Design', '20 barg / −45 °C'], ['Service', 'C₂H₄']],
  },
  {
    id: 'TK-102', kind: 'sphere', area: 'feed', pos: [-47.5, 0, -15], p: { r: 5.4 },
    name: { en: 'Ethylene sphere', th: 'ถังทรงกลมเก็บเอทิลีน' },
    blurb: { en: 'Second ethylene sphere — swing tank for receipt and send-out.', th: 'ถังเอทิลีนลูกที่สอง ใช้สลับรับ-จ่าย' },
    specs: [['Ø', '10.8 m'], ['Design', '20 barg / −45 °C'], ['Service', 'C₂H₄']],
  },
  {
    id: 'V-111', kind: 'bullets', area: 'feed', pos: [-47.5, 0, 5.5], p: { n: 3, r: 1.5, l: 11, spacing: 4.5 },
    name: { en: 'Chlorine bullets', th: 'ถังเก็บคลอรีนเหลว' },
    blurb: { en: 'Liquid chlorine under its own vapour pressure (~8 bar at 30 °C). Feeds the direct chlorinator.', th: 'คลอรีนเหลวที่ความดันไอของตัวเอง (~8 bar ที่ 30 °C) ป้อนเข้าเครื่องปฏิกรณ์คลอริเนชันตรง' },
    specs: [['Count', '3 × 75 m³'], ['Service', 'Cl₂ (l)']],
  },
  {
    id: 'R-101', kind: 'vessel', area: 'edc', pos: [-27, 0, -31], p: { r: 1.6, h: 9, skirt: 2.6 },
    name: { en: 'Direct chlorinator', th: 'เครื่องปฏิกรณ์คลอริเนชันตรง' },
    blurb: { en: 'C₂H₄ + Cl₂ → C₂H₄Cl₂ (EDC) in boiling EDC with FeCl₃ catalyst. Strongly exothermic (≈ −200 kJ/mol); the heat boils the EDC product.', th: 'C₂H₄ + Cl₂ → EDC ในของเหลว EDC เดือด มี FeCl₃ เป็นตัวเร่ง คายความร้อนสูง (≈ −200 kJ/mol)' },
    specs: [['T', '85–120 °C'], ['Catalyst', 'FeCl₃'], ['Selectivity', '> 99 %']],
  },
  {
    id: 'R-102', kind: 'vessel', area: 'edc', pos: [-27, 0, -19], p: { r: 2.2, h: 14, skirt: 3 },
    name: { en: 'Oxychlorination reactor', th: 'เครื่องปฏิกรณ์ออกซีคลอริเนชัน' },
    blurb: { en: 'Fluidised bed: C₂H₄ + 2 HCl + ½ O₂ → EDC + H₂O over CuCl₂. Consumes the HCl made in the cracker — the heart of the "balanced" process.', th: 'ฟลูอิไดซ์เบด: C₂H₄ + 2HCl + ½O₂ → EDC + H₂O บน CuCl₂ ใช้ HCl จากเตาแตกตัวกลับมา — หัวใจของกระบวนการแบบสมดุล' },
    specs: [['T', '220–250 °C'], ['P', '3–5 bar'], ['Catalyst', 'CuCl₂/Al₂O₃']],
  },
  {
    id: 'C-101', kind: 'column', area: 'edc', pos: [-19.5, 0, -26], p: { r: 2.0, h: 24, skirt: 3 }, cut: 'column', preset: 'edc',
    name: { en: 'EDC purification column', th: 'หอกลั่นทำ EDC ให้บริสุทธิ์' },
    blurb: { en: 'Removes water, light ends and heavies. Cracker feed must be ≥ 99.5 % EDC — impurities speed up coking in the furnace.', th: 'แยกน้ำ สารเบาและสารหนักออก EDC ป้อนเตาต้องบริสุทธิ์ ≥ 99.5 % ไม่งั้นเตาจะเกิดโค้กเร็ว' },
    specs: [['Ø', '4.0 m'], ['Trays', '40 sieve'], ['P top', '1.5 bar']],
  },
  {
    id: 'F-201', kind: 'furnace', area: 'crack', pos: [-4, 0, -22.5], p: { w: 16, d: 7, h: 9 }, cut: 'furnace',
    name: { en: 'EDC cracking furnace', th: 'เตาแตกตัว EDC' },
    blurb: { en: 'C₂H₄Cl₂ → C₂H₃Cl (VCM) + HCl at 480–510 °C. Endothermic (+71 kJ/mol), 50–60 % conversion per pass; coke forces periodic decoking.', th: 'EDC → VCM + HCl ที่ 480–510 °C ดูดความร้อน (+71 kJ/mol) แปลงได้ 50–60 % ต่อรอบ มีโค้กสะสมต้องหยุดเผาโค้กเป็นระยะ' },
    specs: [['COT', '≈ 490 °C'], ['Duty', '≈ 50 MW fired'], ['Run', '2–3 months']],
  },
  {
    id: 'C-201', kind: 'column', area: 'crack', pos: [9.5, 0, -27], p: { r: 1.5, h: 13, skirt: 3 },
    name: { en: 'Quench tower', th: 'หอดับความร้อน (Quench)' },
    blurb: { en: 'Cools cracked gas within seconds to freeze side reactions and wash out coke and tars.', th: 'ลดอุณหภูมิแก๊สจากเตาภายในไม่กี่วินาทีเพื่อหยุดปฏิกิริยาข้างเคียงและชะล้างโค้ก/ทาร์' },
    specs: [['Ø', '3.0 m'], ['Out', '≈ 50 °C']],
  },
  {
    id: 'E-301', kind: 'hx', area: 'crack', pos: [-15, 0, 6.5], p: { L: 4.8, D: 0.8 }, cut: 'hx', preset: 'edcCooler',
    name: { en: 'EDC product cooler', th: 'เครื่องแลกเปลี่ยนความร้อนทำให้ EDC เย็น' },
    blurb: { en: 'Shell-and-tube, 1 shell / 1 tube pass, counter-current. Hot EDC on the shell side zig-zags across segmental baffles; cooling water in the tubes.', th: 'แบบเปลือกและท่อ 1-1 ไหลสวนทาง EDC ร้อนไหลซิกแซกผ่านแผ่นกั้น (baffle) ด้านเปลือก น้ำหล่อเย็นไหลในท่อ' },
    specs: [['TEMA', 'BEM'], ['Shell', 'Ø0.8 × 4.8 m'], ['Tubes', '1″ OD, Δ 1.25']],
  },
  {
    id: 'E-302', kind: 'hx', area: 'crack', pos: [-5.5, 0, 6.5], p: { L: 4.8, D: 0.8 }, cut: 'hx', preset: 'quenchCooler',
    name: { en: 'Quench liquid cooler', th: 'เครื่องทำความเย็นของเหลว Quench' },
    blurb: { en: 'Removes the heat picked up in the quench tower before the liquid is pumped back to the top.', th: 'ระบายความร้อนที่ของเหลว quench รับมาจากหอ ก่อนปั๊มกลับขึ้นยอดหอ' },
    specs: [['TEMA', 'BEM'], ['Shell', 'Ø0.8 × 4.8 m']],
  },
  {
    id: 'E-303', kind: 'hx', area: 'crack', pos: [4, 0, 6.5], p: { L: 4.8, D: 0.8 }, cut: 'hx', preset: 'feedInterchanger',
    name: { en: 'Feed/bottoms interchanger', th: 'เครื่องแลกเปลี่ยนความร้อนป้อน/ก้นหอ' },
    blurb: { en: 'Heat recovery: hot recycle EDC preheats cold cracker feed — a classic pinch-analysis match.', th: 'นำความร้อนกลับมาใช้: EDC ร้อนจากรีไซเคิลอุ่นสารป้อนเย็น — คู่แลกเปลี่ยนแบบ pinch analysis' },
    specs: [['TEMA', 'BEM'], ['Service', 'EDC / EDC']],
  },
  {
    id: 'C-301', kind: 'column', area: 'vcm', pos: [16.5, 0, -29], p: { r: 1.3, h: 26, skirt: 3 }, cut: 'column', preset: 'hcl',
    name: { en: 'HCl column', th: 'หอกลั่นแยก HCl' },
    blurb: { en: 'Takes HCl overhead at ~12 bar with a refrigerated condenser; HCl goes back to oxychlorination.', th: 'แยก HCl ออกทางยอดที่ ~12 bar ด้วยคอนเดนเซอร์แบบทำความเย็น ส่ง HCl กลับไปหน่วยออกซีคลอริเนชัน' },
    specs: [['Ø', '2.6 m'], ['P', '12 bar'], ['Top', '≈ −25 °C']],
  },
  {
    id: 'C-302', kind: 'column', area: 'vcm', pos: [24.5, 0, -29], p: { r: 1.15, h: 28, skirt: 3 }, cut: 'column', preset: 'vcm',
    name: { en: 'VCM column', th: 'หอกลั่น VCM' },
    blurb: { en: 'Separates 99.9 % VCM overhead from unconverted EDC, which is recycled to purification.', th: 'แยก VCM บริสุทธิ์ 99.9 % ทางยอด EDC ที่ยังไม่แปลงออกทางก้นแล้ววนกลับไปกลั่นใหม่' },
    specs: [['Ø', '2.3 m'], ['P', '6 bar'], ['Product', 'VCM 99.9 %']],
  },
  {
    id: 'TK-301', kind: 'sphere', area: 'vcm', pos: [41, 0, -31.5], p: { r: 4.6 },
    name: { en: 'VCM sphere', th: 'ถังทรงกลมเก็บ VCM' },
    blurb: { en: 'Pressurised VCM storage (~4 bar). VCM is a carcinogen — continuous leak detection and closed sampling.', th: 'เก็บ VCM ภายใต้ความดัน (~4 bar) VCM เป็นสารก่อมะเร็ง จึงมีระบบตรวจจับรั่วและเก็บตัวอย่างแบบปิด' },
    specs: [['Ø', '9.2 m'], ['Service', 'C₂H₃Cl']],
  },
  {
    id: 'TK-302', kind: 'sphere', area: 'vcm', pos: [52.5, 0, -31.5], p: { r: 4.6 },
    name: { en: 'VCM sphere', th: 'ถังทรงกลมเก็บ VCM' },
    blurb: { en: 'Second VCM sphere feeding the polymerisation reactors.', th: 'ถัง VCM ลูกที่สอง ป้อนเครื่องปฏิกรณ์พอลิเมอไรเซชัน' },
    specs: [['Ø', '9.2 m'], ['Service', 'C₂H₃Cl']],
  },
  ...['R-401', 'R-402', 'R-403'].map((id, i) => ({
    id, kind: 'reactor', area: 'pvc', pos: [40 + i * 6.5, 0, -15], p: { r: 2.2, h: 6.5 }, cut: 'reactor',
    name: { en: 'PVC suspension reactor', th: 'เครื่องปฏิกรณ์ PVC แบบแขวนลอย' },
    blurb: { en: 'VCM droplets dispersed in water by two Rushton turbines polymerise into PVC grains at 50–65 °C. ≈ −1540 kJ per kg of VCM must leave through the jacket.', th: 'หยด VCM กระจายในน้ำด้วยใบกวน Rushton 2 ชั้น เกิดเป็นเม็ด PVC ที่ 50–65 °C ต้องดึงความร้อน ≈ 1540 kJ ต่อ kg VCM ออกทางแจ็กเก็ต' },
    specs: [['V', '≈ 120 m³'], ['Batch', '≈ 6 h'], ['T', '57 °C']],
  })),
  {
    id: 'C-401', kind: 'column', area: 'pvc', pos: [38.5, 0, 6], p: { r: 0.95, h: 14, skirt: 2.4 }, viewFrom: 'north',
    name: { en: 'Slurry stripper', th: 'หอสตริปสเลอรี' },
    blurb: { en: 'Steam strips residual VCM out of the PVC slurry down to ppm levels.', th: 'ใช้ไอน้ำดึง VCM ที่ค้างในสเลอรี PVC ออกจนเหลือระดับ ppm' },
    specs: [['Ø', '1.9 m'], ['Residual VCM', '< 1 ppm']],
  },
  {
    id: 'D-401', kind: 'dryer', area: 'pvc', pos: [46.5, 0, 6.5], p: { r: 1.5, l: 10 }, viewFrom: 'north',
    name: { en: 'PVC dryer', th: 'เครื่องอบแห้ง PVC' },
    blurb: { en: 'Centrifuged wet cake is dried in hot air to < 0.3 % moisture; a cyclone recovers the fines.', th: 'เค้กเปียกจากเครื่องเหวี่ยงถูกอบด้วยลมร้อนจนความชื้น < 0.3 % ไซโคลนเก็บผงละเอียด' },
    specs: [['Moisture', '< 0.3 %']],
  },
  ...[0, 1, 2, 3].map((i) => ({
    id: `SI-50${i + 1}`, kind: 'silo', area: 'pvc', pos: [39.5 + i * 5.2, 0, 21.5], p: { r: 2.2, h: 13 },
    name: { en: 'PVC resin silo', th: 'ไซโลเก็บเม็ดพลาสติก PVC' },
    blurb: { en: 'Bulk PVC powder storage; trucks load from the bottom.', th: 'เก็บผง PVC รถบรรทุกรับสินค้าจากด้านล่าง' },
    specs: [['Capacity', '≈ 400 t']],
  })),
  {
    id: 'CT-901', kind: 'coolingTower', area: 'util', pos: [-46, 0, 27], p: { cells: 3, cw: 8, d: 9, h: 8.5 },
    name: { en: 'Cooling tower', th: 'หอหล่อเย็น' },
    blurb: { en: 'Induced-draft, 3 cells. Supplies ~31 °C cooling water to every exchanger; return ~41 °C.', th: 'แบบดูดอากาศ 3 เซลล์ จ่ายน้ำหล่อเย็น ~31 °C ให้ทุกเครื่องแลกเปลี่ยนความร้อน น้ำกลับ ~41 °C' },
    specs: [['Cells', '3'], ['Supply', '31 °C'], ['Return', '41 °C']],
  },
  {
    id: 'FL-901', kind: 'flare', area: 'util', pos: [58, 0, -41.5], p: { h: 40 },
    name: { en: 'Flare stack', th: 'หอเผาทิ้ง (Flare)' },
    blurb: { en: 'Safely burns relief and start-up gases. Chlorinated vents go to a separate incinerator.', th: 'เผาแก๊สจากวาล์วระบายและช่วงเดินเครื่อง ส่วนแก๊สที่มีคลอรีนส่งเข้าเตาเผาแยก' },
    specs: [['H', '40 m']],
  },
  ...[[5.5, 22.5], [18.5, 22.5], [5.5, 31.5], [18.5, 31.5]].map(([x, z], i) => ({
    id: `TK-60${i + 1}`, kind: 'tank', area: 'util', pos: [x, 0, z], p: { r: 3.9, h: 7.5 },
    name: { en: 'EDC storage tank', th: 'ถังเก็บ EDC' },
    blurb: { en: 'Atmospheric EDC storage inside a bunded tank farm with foam pourers.', th: 'ถังเก็บ EDC ความดันบรรยากาศ ในพื้นที่มีคันกั้น พร้อมระบบโฟมดับเพลิง' },
    specs: [['V', '≈ 350 m³']],
  })),
  {
    id: 'CCR', kind: 'building', area: 'util', pos: [-20, 0, 24], p: { w: 16, d: 9, h: 5, kind: 'control' },
    name: { en: 'Central control room', th: 'ห้องควบคุมกลาง' },
    blurb: { en: 'Blast-resistant control building running the DCS for the whole complex.', th: 'อาคารควบคุมทนแรงระเบิด ควบคุมทั้งโรงงานผ่านระบบ DCS' },
    specs: [],
  },
]

export const UNIT_BY_ID = Object.fromEntries(UNITS.map((u) => [u.id, u]))

// Block flow for the bottom process strip
export const FLOW = [
  { id: 'TK-101', label: { en: 'C₂H₄ + Cl₂', th: 'C₂H₄ + Cl₂' } },
  { id: 'R-101', label: { en: 'Chlorination', th: 'คลอริเนชัน' } },
  { id: 'C-101', label: { en: 'EDC column', th: 'หอกลั่น EDC' } },
  { id: 'F-201', label: { en: 'Cracker', th: 'เตาแตกตัว' } },
  { id: 'E-301', label: { en: 'Exchangers', th: 'เครื่องแลกเปลี่ยนความร้อน' } },
  { id: 'C-301', label: { en: 'HCl column', th: 'หอ HCl' } },
  { id: 'C-302', label: { en: 'VCM column', th: 'หอ VCM' } },
  { id: 'R-401', label: { en: 'PVC reactors', th: 'ปฏิกรณ์ PVC' } },
  { id: 'SI-501', label: { en: 'Silos', th: 'ไซโล' } },
]

// ---------------------------------------------------------------------------------------
// Design presets for the live models
export const FLUIDS = {
  edc: { name: { en: 'EDC (liquid)', th: 'EDC เหลว' }, rho: 1170, cp: 1300, mu: 0.00048, k: 0.13 },
  quench: { name: { en: 'Quench liquid', th: 'ของเหลว quench' }, rho: 1150, cp: 1450, mu: 0.0006, k: 0.14 },
  cw: { name: { en: 'Cooling water', th: 'น้ำหล่อเย็น' }, rho: 994, cp: 4180, mu: 0.00072, k: 0.62 },
}

export const HX_PRESETS = {
  edcCooler: {
    shell: 'edc', tube: 'cw', hotSide: 'shell',
    defaults: { mShell: 40, mTube: 70, tShellIn: 85, tTubeIn: 31, baffle: 0.35, fouling: 1 },
  },
  quenchCooler: {
    shell: 'quench', tube: 'cw', hotSide: 'shell',
    defaults: { mShell: 45, mTube: 80, tShellIn: 96, tTubeIn: 31, baffle: 0.4, fouling: 1 },
  },
  feedInterchanger: {
    shell: 'edc', tube: 'edc', hotSide: 'shell',
    defaults: { mShell: 30, mTube: 35, tShellIn: 140, tTubeIn: 40, baffle: 0.3, fouling: 1 },
  },
}

// trays: TS tray spacing (m), hw weir height (m), dh hole dia (mm)
export const COLUMN_PRESETS = {
  vcm: { D: 2.3, TS: 0.5, hw: 0.05, MW: 62.5, Ttop: 308, rhoL: 900, sigma: 14, dDesign: 14, R: 0.7, P: 6, Prange: [4, 9], Rrange: [0.2, 2.5], product: 'VCM' },
  hcl: { D: 2.6, TS: 0.5, hw: 0.05, MW: 36.5, Ttop: 248, rhoL: 1000, sigma: 10, dDesign: 8.2, R: 3.0, P: 12, Prange: [8, 16], Rrange: [1, 5], product: 'HCl' },
  edc: { D: 4.0, TS: 0.6, hw: 0.05, MW: 99, Ttop: 363, rhoL: 1150, sigma: 20, dDesign: 40, R: 0.5, P: 1.5, Prange: [1.1, 3], Rrange: [0.15, 1.5], product: 'EDC' },
}

export const DESIGN = {
  vcmTph: 50, // design VCM make, t/h (illustrative)
}
