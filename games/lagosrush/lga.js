// ===================== lga.js — the 20 Local Government Areas of Lagos State, in the order you run through them =====================
// kind:    look of the scenery   city = tall towers · coast = palms & low houses · port = shipping containers · rough = unfinished roads & sand · market = stalls & crowds
// pothole: 0..1 how broken the road is   flood: 0..1 chance of flooded patches   traffic: 1 = normal   heavy: more trucks
// tint:    the colour the whole picture is nudged towards (so each LGA feels different)
// One LGA is LGA_LEN metres long; after Badagry you loop back to Ikeja, a bit faster.
const LGA_LEN = 380;
const LGAS = [
  { n: 'Ikeja',            kind: 'city',   tint: [110, 150, 255], pothole: 0.05, flood: 0.00, traffic: 1.0,  tag: 'The state capital' },
  { n: 'Ifako-Ijaiye',     kind: 'rough',  tint: [200, 150, 100], pothole: 0.30, flood: 0.10, traffic: 0.9,  tag: 'Mind the bad patches' },
  { n: 'Agege',            kind: 'market', tint: [220, 170,  90], pothole: 0.25, flood: 0.05, traffic: 1.1,  tag: 'Pass the rail line' },
  { n: 'Lagos Mainland',   kind: 'city',   tint: [130, 160, 220], pothole: 0.10, flood: 0.05, traffic: 1.1,  tag: 'Yaba, Ebute-Metta and the bridge ahead' },
  { n: 'Surulere',         kind: 'market', tint: [230, 150, 120], pothole: 0.18, flood: 0.10, traffic: 1.1,  tag: 'Home of the stadium' },
  { n: 'Lagos Island',     kind: 'city',   tint: [150, 170, 255], pothole: 0.05, flood: 0.10, traffic: 1.2,  tag: 'Marina, CMS and Broad Street' },
  { n: 'Eti-Osa',          kind: 'city',   tint: [100, 190, 255], pothole: 0.02, flood: 0.25, traffic: 1.1,  tag: 'Victoria Island and Lekki. Watch for flood!' },
  { n: 'Ibeju-Lekki',      kind: 'coast',  tint: [ 90, 200, 190], pothole: 0.20, flood: 0.15, traffic: 0.7,  tag: 'Dangote country' },
  { n: 'Epe',              kind: 'coast',  tint: [ 90, 190, 140], pothole: 0.30, flood: 0.30, traffic: 0.7,  tag: 'Lagoon and fish markets' },
  { n: 'Ikorodu',          kind: 'rough',  tint: [210, 120,  80], pothole: 0.80, flood: 0.25, traffic: 1.2,  tag: 'Ikorodu road: potholes everywhere!' },
  { n: 'Kosofe',           kind: 'rough',  tint: [190, 140, 110], pothole: 0.35, flood: 0.25, traffic: 1.1,  tag: 'Ojota, Ketu, Mile 12' },
  { n: 'Shomolu',          kind: 'market', tint: [230, 160, 100], pothole: 0.25, flood: 0.10, traffic: 1.1,  tag: 'Bariga and Onipanu' },
  { n: 'Mushin',           kind: 'market', tint: [225, 140,  90], pothole: 0.35, flood: 0.15, traffic: 1.25, tag: 'Busy, busy Mushin' },
  { n: 'Oshodi-Isolo',     kind: 'market', tint: [235, 150,  70], pothole: 0.30, flood: 0.10, traffic: 1.35, tag: 'Oshodi: danfos everywhere' },
  { n: 'Alimosho',         kind: 'rough',  tint: [200, 140, 100], pothole: 0.40, flood: 0.15, traffic: 1.0,  tag: 'The biggest LGA, with bad roads' },
  { n: 'Apapa',            kind: 'port',   tint: [140, 150, 170], pothole: 0.35, flood: 0.10, traffic: 1.0,  tag: 'Port roads and trucks', heavy: true },
  { n: 'Ajeromi-Ifelodun', kind: 'port',   tint: [150, 150, 150], pothole: 0.45, flood: 0.30, traffic: 1.0,  tag: 'Flooded streets near the port', heavy: true },
  { n: 'Amuwo-Odofin',     kind: 'port',   tint: [130, 160, 170], pothole: 0.25, flood: 0.15, traffic: 1.0,  tag: 'Festac and Mile 2', heavy: true },
  { n: 'Ojo',              kind: 'rough',  tint: [205, 130,  90], pothole: 0.50, flood: 0.20, traffic: 0.9,  tag: 'Okokomaiko, rough road' },
  { n: 'Badagry',          kind: 'coast',  tint: [ 80, 190, 170], pothole: 0.35, flood: 0.20, traffic: 0.7,  tag: 'The old slave port by the sea' },
];
const lgaIdx = d => Math.floor(Math.max(0, d) / LGA_LEN) % LGAS.length;
const lgaAt = d => LGAS[lgaIdx(d)];
const lgaLoop = d => Math.floor(Math.max(0, d) / (LGA_LEN * LGAS.length));
