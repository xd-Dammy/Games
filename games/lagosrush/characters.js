// ===================== characters.js — ONE ROW PER CHARACTER (this is the "character spreadsheet") =====================
// To add a character: copy a row, change the values, and write a play for it in story.js (PLAYS[scene]).
//   name / role / blurb : text shown on the dashboard
//   price (₦ coins) or gems (💎 diamonds) : what it costs to unlock. 0 = free
//   style : tee (plain shirt) · jersey · ankara · agbada · hoodie · police · yahoo     (how the body is drawn)
//   shirt trim pants skin hair : colours [r,g,b]            hat : none · cap · beret · nurse · flatcap · corpcap · headband
//   back : text on the back of the shirt   camo : camouflage pattern   vest : colour of a hi-vis vest over the shirt
//   mode : free (just run) · chase (catch a runner) · hunted (the law is behind you)     cop : who chases you when hunted (police · army · lastma)
//   scene : the animated story that plays before the run (see PLAYS in story.js)
// The order matters only for saved unlocks: keep the first six where they are and add new characters at the END.
const CHARACTERS = [
  { name: 'Naija',        price: 0,     style: 'jersey', role: '🏃 Everyday runner', blurb: 'Match day! The Super Eagles are about to kick off. Run to the stadium before it is too late.', scene: 'naija', mode: 'free',
    shirt: [28, 150, 78], trim: [245, 245, 245], pants: [245, 245, 245], skin: [140, 92, 62], hair: [24, 20, 20] },
  { name: 'Amaka',        price: 3500,  style: 'ankara', role: '👗 Owambe guest · Runner', blurb: 'The last bus home is leaving the owambe. Catch it, or walk to Ikeja in heels!', scene: 'amaka', mode: 'free',
    shirt: [235, 160, 30], trim: [150, 40, 140], pants: [125, 40, 125], skin: [120, 78, 52], hair: [20, 16, 16] },
  { name: 'Chief Bello',  price: 5000,  style: 'agbada', role: '🎩 Big man · Runner', blurb: 'His car just died and the board meeting starts in ten minutes. Lagos traffic waits for nobody.', scene: 'chief', mode: 'free',
    shirt: [45, 95, 205], trim: [235, 215, 120], pants: [235, 235, 235], skin: [150, 100, 70], hair: [24, 20, 20] },
  { name: 'Kazeem',       price: 6000,  style: 'hoodie', role: '🧢 Area boy · On the run', blurb: 'LASTMA is clearing the market and your goods are on the road. Do not let them catch you!', scene: 'kazeem', mode: 'hunted', cop: 'lastma',
    shirt: [44, 44, 56], trim: [255, 210, 60], pants: [60, 75, 170], skin: [105, 68, 46], hair: [20, 16, 16] },
  { name: 'Officer Bala', price: 7500,  style: 'police', role: '🚔 Police · Chase', blurb: 'A radio tip-off: Yahoo Boys at a cyber café. They scatter. Catch the boss before he gets away!', scene: 'bala', mode: 'chase',
    shirt: [48, 78, 140], trim: [240, 200, 60], pants: [28, 28, 38], skin: [112, 72, 50], hair: [20, 16, 16] },
  { name: 'Slim Jay',     gems: 60,     style: 'yahoo',  role: '💰 Yahoo Boy · On the run', blurb: 'The sirens came out of nowhere. Run before the police catch you. Three stumbles close together and you are caught.', scene: 'slimjay', mode: 'hunted', cop: 'police',
    shirt: [130, 50, 190], trim: [255, 210, 60], pants: [30, 30, 40], skin: [130, 86, 58], hair: [20, 16, 16] },
  // ---- new ----
  { name: 'Chidi',        price: 9000,  style: 'tee',    role: '🎓 Corps member · Runner', blurb: 'The NYSC camp gate closes at six. Run, corper, run!', scene: 'chidi', mode: 'free', hat: 'corpcap', back: 'NYSC',
    shirt: [196, 176, 124], trim: [40, 140, 70], pants: [176, 156, 106], skin: [128, 84, 58], hair: [22, 18, 18] },
  { name: 'Tunde',        price: 11000, style: 'tee',    role: '🚌 Danfo driver · Chase', blurb: 'A thief just snatched the whole day\'s takings. Nobody steals from Tunde and gets away!', scene: 'tunde', mode: 'chase', hat: 'flatcap', back: 'DANFO', vest: [247, 198, 28],
    shirt: [236, 236, 238], trim: [40, 40, 48], pants: [50, 60, 96], skin: [118, 76, 52], hair: [20, 16, 16] },
  { name: 'Nurse Ada',    price: 13000, style: 'tee',    role: '🩺 Nurse · Chase', blurb: 'Someone grabbed the blood for an emergency operation. Every second counts, run!', scene: 'ada', mode: 'chase', hat: 'nurse', back: '+',
    shirt: [60, 172, 190], trim: [220, 40, 50], pants: [50, 150, 170], skin: [126, 82, 56], hair: [20, 16, 16] },
  { name: 'Sgt. Amina',   gems: 40,     style: 'tee',    role: '🪖 Army · Chase', blurb: 'The gang boss slipped through the checkpoint. The army does not let go, so chase him down!', scene: 'amina', mode: 'chase', hat: 'beret', back: 'ARMY', camo: true,
    shirt: [76, 98, 58], trim: [200, 40, 40], pants: [60, 82, 50], skin: [112, 72, 50], hair: [20, 16, 16] },
];
const OUTFITS = CHARACTERS;          // the rest of the game still calls the table OUTFITS

// extra people who appear in the stories but cannot be played
const LOOKS = {
  yahooA:  { style: 'yahoo', shirt: [130, 50, 190], trim: [255, 210, 60], pants: [30, 30, 40], skin: [130, 86, 58], hair: [20, 16, 16] },
  yahooB:  { style: 'yahoo', shirt: [235, 170, 40], trim: [255, 210, 60], pants: [30, 30, 40], skin: [104, 68, 46], hair: [20, 16, 16] },
  yahooC:  { style: 'yahoo', shirt: [40, 160, 150], trim: [255, 210, 60], pants: [30, 30, 40], skin: [148, 100, 68], hair: [20, 16, 16] },
  boss:    { style: 'yahoo', shirt: [210, 60, 90], trim: [255, 210, 60], pants: [30, 30, 40], skin: [120, 80, 54], hair: [20, 16, 16], sc: 1.1 },
  police:  { style: 'police', shirt: [48, 78, 140], trim: [240, 200, 60], pants: [28, 28, 38], skin: [112, 72, 50], hair: [20, 16, 16] },
  army:    { style: 'tee', shirt: [76, 98, 58], trim: [200, 40, 40], pants: [60, 82, 50], skin: [112, 72, 50], hair: [20, 16, 16], hat: 'beret', back: 'ARMY', camo: true },
  lastma:  { style: 'police', shirt: [240, 140, 30], trim: [255, 255, 255], pants: [40, 40, 52], skin: [112, 72, 50], hair: [20, 16, 16], back: 'LASTMA' },
  trader:  { style: 'tee', shirt: [200, 70, 90], trim: [255, 255, 255], pants: [50, 60, 100], skin: [120, 78, 52], hair: [20, 16, 16] },
  trader2: { style: 'tee', shirt: [60, 130, 200], trim: [255, 255, 255], pants: [50, 50, 60], skin: [96, 62, 42], hair: [20, 16, 16] },
  fan:     { style: 'jersey', shirt: [28, 150, 78], trim: [245, 245, 245], pants: [60, 60, 70], skin: [118, 78, 52], hair: [20, 16, 16] },
  fan2:    { style: 'jersey', shirt: [245, 245, 245], trim: [28, 150, 78], pants: [60, 60, 70], skin: [140, 92, 62], hair: [20, 16, 16] },
  guest:   { style: 'ankara', shirt: [200, 60, 90], trim: [250, 220, 80], pants: [60, 40, 100], skin: [128, 86, 58], hair: [20, 16, 16] },
  guest2:  { style: 'agbada', shirt: [140, 40, 60], trim: [235, 215, 120], pants: [235, 235, 235], skin: [110, 72, 48], hair: [20, 16, 16] },
  driver:  { style: 'tee', shirt: [90, 90, 100], trim: [40, 40, 48], pants: [40, 40, 50], skin: [112, 72, 50], hair: [20, 16, 16], hat: 'flatcap' },
  conductor: { style: 'tee', shirt: [70, 130, 200], trim: [255, 255, 255], pants: [50, 50, 60], skin: [100, 66, 44], hair: [20, 16, 16] },
  doctor:  { style: 'tee', shirt: [245, 245, 245], trim: [60, 150, 200], pants: [60, 80, 120], skin: [130, 86, 58], hair: [20, 16, 16] },
  guard:   { style: 'tee', shirt: [60, 90, 60], trim: [255, 255, 255], pants: [50, 50, 56], skin: [100, 66, 44], hair: [20, 16, 16], hat: 'cap' },
  thief:   { style: 'yahoo', shirt: [60, 60, 70], trim: [255, 210, 60], pants: [30, 30, 40], skin: [118, 78, 52], hair: [20, 16, 16] },
  kidnapper: { style: 'yahoo', shirt: [86, 56, 40], trim: [255, 210, 60], pants: [40, 40, 48], skin: [104, 68, 46], hair: [20, 16, 16] },
};
