// Character rig: constants, analytic 2-bone IK, forward kinematics and the
// action compiler (storyboard events -> keyframe tracks). Pure TS so both the
// renderer and the 2D label projector share exactly the same motion.
import * as THREE from 'three';
import { Track, V3, rng } from './math';

/** Frames each body pose is held (cel-toon 'on twos'). 2 = 15 poses/s at 30 fps; set 1 to disable (smooth). */
export const TWOS_HOLD = 2;

export const L1 = 0.29;
export const L2 = 0.28;
export const SHOULDER: V3 = [0.25, 0, -0.03];
export const HIP_Z = 0.78;
export const HEAD_SCALE = 1.14;
export const HEAD_C = new THREE.Vector3(0, 0, 0.065 + 0.21 * HEAD_SCALE);

export type Look = { skin: string; hair: string; hairStyle: 'spiky' | 'round' | 'cap' | 'side' | 'bob' | 'hijab' | 'underhat'; hatHair?: boolean; outfit: 'hoodie' | 'gown' | 'scrubs' | 'labcoat' | 'tee' | 'suit'; helmet?: boolean; patch?: boolean; noNape?: boolean; mustache?: string; mask?: boolean; glasses?: boolean; top?: string; topDark?: string; legs?: string;
  // EP022 (India village): headcloth colour, long kurta skirt, sari drape colour (+ ankle-length skirt), bare feet, bindi
  turban?: string; kurta?: boolean; sari?: string; barefoot?: boolean; bindi?: string;
  // SW17: reading glasses frame colour (thick rims + temple arms, Character.tsx)
  specs?: string;
  // SW16: gold chain + pendant worn over the khimar front panel (colour), only on hijab looks
  necklace?: string;
  // SW19: oversized ride-hailing jacket (colour/dark trim), folded paper in the right jacket pocket, cloth-mask colour
  jacket?: string; jacketDark?: string; pocketPaper?: boolean; maskColor?: string;
  // SW22: jacketBands false = plain jacket without the reflective ojol bands
  jacketBands?: boolean;
  // ST02: graduation sash colour (diagonal drape like the sari pallu)
  sash?: string;
  // ST04: short checked sarung worn over bare legs (colour, check-line colour, waistband colour, bottom z below the hips)
  sarungShort?: string; sarungDark?: string; sarungLight?: string; sarungLen?: number;
  // BENGIS (Si Bengis dari Timur), all optional / default off:
  // Muay Thai shorts (colour) + waistband colour/text (canvas texture wrapped round the band); boxing gloves + hand-wrap colour;
  // stud earrings; blush colour override; oversized tee shell colour + graffiti chest print text/accent; silver chain (+ cross);
  // right wristband; snapback cap colour (+ globe logo, yaw tilt rad); sneaker upper/sole colours; hand mic in the right hand
  shorts?: string; shortsBand?: string; shortsText?: string; gloves?: string; wraps?: string; earring?: string; blush?: string;
  tee?: string; teeText?: string; teeAccent?: string; chain?: string; chainCross?: boolean; wristR?: string;
  snapback?: string; capLogo?: boolean; capTilt?: number; shoe?: string; sole?: string; mic?: boolean;
  // iris colour override, shortHair = fringe lifted off the brows, abs = pec/ab line colour on a shirtless torso
  iris?: string; shortHair?: boolean; abs?: string;
  // EP029 Dajjal: which eye (1=right/+x, -1=left/-x) renders clouded/blind (no catchlights, pale iris)
  blindEye?: 1 | -1;
  // small back print text on the tee (upper back)
  teeBack?: string;
  // snapback worn backwards (brim + logo at the back, adjuster opening above the forehead)
  capBack?: boolean;
  // ear shell colour (BENGIS solid ears, shortHair looks)
  ear?: string;
  // BENGIS walkout robe: satin colour, lapel/collar/hem trim, cuff colour, generic chest patches, back print text
  // hairFade: nape/side fade band colour (short-crop shell looks)
  hairFade?: string;
  robe?: string; robeLapel?: string; robeCuff?: string; robePatches?: boolean; robeBack?: string; robeBackSub?: string;
  // bg01: studio headphones (cup colour) worn over the hair
  headphones?: string;
  // nt01 (Kursi Bapak): batik 'base|motif|accent' shirt texture; jacket sleeves + chest/sleeve stripe + open front strip; belly; hair bun; long back hair;
  // vest colour over the shirt; brow colour; wet = teary lower lids + one drop on the cheek
  batik?: string; jacketSleeves?: boolean; jacketStripe?: string; jacketOpen?: boolean; belly?: boolean | number; fringe?: boolean; quiff?: boolean; bun?: boolean; longHair?: boolean; vest?: string; brow?: string; wet?: boolean;
  // nt02 (Santa Wajib Lapor): costume layers, see Nt2Wear.tsx
  nt2?: import('./Nt2Wear').Nt2 };
export const LOOKS: Record<string, Look> = {
  // EP020 UFC: "shirtless" via top = skin tone
  khabib: { skin: '#E3B088', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#E3B088', topDark: '#E3B088', legs: '#23252C', mustache: '#1B1E2B' },
  // EP021 "3 Cewek, Bebek, dan Surga" (meme comedy skit)
  gadis1: { skin: '#F2CBA6', hair: '#2A1C14', hairStyle: 'bob', outfit: 'tee', top: '#E86A8A', topDark: '#C24F6C', legs: '#2B2630' },
  gadis2: { skin: '#E8B98F', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#5AA8C2', topDark: '#3E85A0', legs: '#2B2630' },
  gadis3: { skin: '#F7CBA6', hair: '#6A3B1E', hairStyle: 'spiky', outfit: 'tee', top: '#8E6AE8', topDark: '#6E4DC2', legs: '#2B2630' },
  // nt02 Santa Wajib Lapor
  nt2_santa: { skin: '#F2BE9C', hair: '#F7F3EA', hairStyle: 'underhat', noNape: true, outfit: 'tee', top: '#D21F2B', topDark: '#D21F2B', legs: '#B81A26', jacketSleeves: true, jacketDark: '#F7F3EA', brow: '#F7F3EA', blush: '#FF7F7F', shoe: '#17171B', sole: '#0C0C0F', iris: '#3F78B8', nt2: { santa: true, sleeves: '#D21F2B' } },
  nt2_santa_s: { skin: '#F2BE9C', hair: '#F7F3EA', hairStyle: 'underhat', noNape: true, outfit: 'tee', top: '#D21F2B', topDark: '#D21F2B', legs: '#B81A26', jacketSleeves: true, jacketDark: '#F7F3EA', brow: '#F7F3EA', blush: '#FF7F7F', shoe: '#17171B', sole: '#0C0C0F', iris: '#3F78B8', nt2: { santa: true, sleeves: '#D21F2B', drape: '#2F6B52', drapeLight: '#E8D9B0' } },
  nt2_ujang: { skin: '#C08558', hair: '#1E1C22', hairStyle: 'round', shortHair: true, hairFade: '#4A3426', outfit: 'tee', top: '#26375E', topDark: '#26375E', legs: '#3C4048', shoe: '#C08558', sole: '#2A5FA8', snapback: '#F0701C', iris: '#4A2E1C', mustache: '#1E1C22', nt2: { vest: '#FF7A1A', vestText: 'PARKIR', towel: true, whistle: 'chest' } },
  nt2_ujang_m: { skin: '#C08558', hair: '#1E1C22', hairStyle: 'round', shortHair: true, hairFade: '#4A3426', outfit: 'tee', top: '#26375E', topDark: '#26375E', legs: '#3C4048', shoe: '#C08558', sole: '#2A5FA8', snapback: '#F0701C', iris: '#4A2E1C', mustache: '#1E1C22', nt2: { vest: '#FF7A1A', vestText: 'PARKIR', towel: true, whistle: 'mouth' } },
  nt2_ujang_n: { skin: '#C08558', hair: '#1E1C22', hairStyle: 'round', shortHair: true, hairFade: '#4A3426', outfit: 'tee', top: '#26375E', topDark: '#26375E', legs: '#3C4048', shoe: '#C08558', sole: '#2A5FA8', iris: '#4A2E1C', mustache: '#1E1C22', nt2: { vest: '#FF7A1A', vestText: 'PARKIR', towel: true, whistle: 'chest' } },
  nt2_ujang_w: { skin: '#C08558', hair: '#1E1C22', hairStyle: 'round', shortHair: true, hairFade: '#4A3426', outfit: 'tee', top: '#26375E', topDark: '#26375E', legs: '#3C4048', shoe: '#C08558', sole: '#2A5FA8', iris: '#4A2E1C', mustache: '#1E1C22', wet: true, nt2: { vest: '#FF7A1A', vestText: 'PARKIR', towel: true, whistle: 'chest' } },
  nt2_ujang_kid: { skin: '#C98E62', hair: '#1E1C22', hairStyle: 'round', shortHair: true, hairFade: '#4A3426', fringe: true, outfit: 'tee', top: '#F4F0E4', topDark: '#F4F0E4', legs: '#A8322A', iris: '#4A2E1C', shoe: '#C98E62', sole: '#B8784E', nt2: { singlet: true } },
  nt2_pakrt: { skin: '#B97F54', hair: '#4A4A50', hairStyle: 'round', shortHair: true, hairFade: '#8A7668', outfit: 'tee', top: '#F2EEE2', topDark: '#D8D2C2', legs: '#B97F54', mustache: '#2A2A30', brow: '#2A2A30', jacket: '#5F6B4A', jacketDark: '#434C34', jacketBands: false, jacketSleeves: true, jacketOpen: true, sarungShort: '#7A2F3C', sarungDark: '#3E1820', sarungLight: '#E0C070', sarungLen: 0.66, shoe: '#5A3A24', sole: '#2A1A10', nt2: { peci: '#17171F' } },
  nt2_parkir2: { skin: '#9C6A44', hair: '#17161B', hairStyle: 'side', outfit: 'tee', top: '#E8D44A', topDark: '#E8D44A', legs: '#2E4A7A', belly: 1.5, shoe: '#9C6A44', sole: '#C8322E', earring: '#F2D27A', nt2: { vest: '#23B45A', vestText: 'PARKIR', shades: true } },
  nt2_warga: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#7FB0A0', topDark: '#5F9080', legs: '#5A6AA8', shoe: '#D9A17A', sole: '#3A6A48', nt2: {} },
  nt2_warga_w: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#7FB0A0', topDark: '#5F9080', legs: '#5A6AA8', shoe: '#D9A17A', sole: '#3A6A48', nt2: { wink: true } },
  nt2_bu: { skin: '#E6B48C', hair: '#3A2018', hairStyle: 'round', outfit: 'tee', top: '#E88AA8', topDark: '#C86A88', legs: '#8A5AA0', earring: '#F2D27A', shoe: '#E6B48C', sole: '#C84A6A', nt2: { curlers: true } },
  nt2_ronda1: { skin: '#B97F54', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#4F7F9C', topDark: '#3A6371', legs: '#3B3028', shoe: '#5A3A24', sole: '#2A1A10', nt2: { drape: '#2F6B52', drapeLight: '#E8D9B0' } },
  nt2_ronda2: { skin: '#CF9A70', hair: '#1B1E2B', hairStyle: 'round', shortHair: true, hairFade: '#4A3426', outfit: 'tee', top: '#C9A03A', topDark: '#A8832A', legs: '#2B2F3A', mustache: '#1B1E2B', shoe: '#5A3A24', sole: '#2A1A10', nt2: { drape: '#8A3A2C', drapeLight: '#F0D9A0', peci: '#23233A' } },
  // nt01 Kursi Bapak: _b = matching Christmas batik (past years), _j = wearing THE JACKET (warm brown, cream stripe), _w = teary
  nt_bapak: { skin: '#C98E66', hair: '#26242A', hairStyle: 'round', outfit: 'tee', top: '#8E2430', topDark: '#8A4F26', legs: '#2B2F3A', mustache: '#26242A', batik: '#8E2430|#E8C878|#2F6F4F', jacket: '#8A4F26', jacketDark: '#5C3116', jacketBands: false, jacketSleeves: true, jacketStripe: '#F0DCAE', jacketOpen: true, belly: true, shoe: '#3A2A22', sole: '#1E1612', shortHair: true, hairFade: '#5A4034' },
  nt_bapak_b: { skin: '#C98E66', hair: '#26242A', hairStyle: 'round', outfit: 'tee', top: '#8E2430', topDark: '#2F6F4F', legs: '#2B2F3A', mustache: '#26242A', batik: '#8E2430|#E8C878|#2F6F4F', belly: true, shoe: '#3A2A22', sole: '#1E1612', shortHair: true, hairFade: '#5A4034' },
  nt_ibu_b: { skin: '#E6B48C', hair: '#2E211C', hairStyle: 'round', outfit: 'tee', top: '#8E2430', topDark: '#2F6F4F', legs: '#2F5A44', batik: '#8E2430|#E8C878|#2F6F4F', bun: true, earring: '#F2D27A', shoe: '#7A2A30', sole: '#3A1418', shortHair: true, fringe: true, hairFade: '#4A3630' },
  nt_ibu: { skin: '#E6B48C', hair: '#3A2C28', hairStyle: 'round', outfit: 'tee', top: '#EFE4D0', topDark: '#C9B690', legs: '#5A6A7A', bun: true, earring: '#F2D27A', shoe: '#5A4A46', sole: '#2A2220', shortHair: true, fringe: true, hairFade: '#4A3630' },
  nt_ibu_w: { skin: '#E6B48C', hair: '#3A2C28', hairStyle: 'round', outfit: 'tee', top: '#EFE4D0', topDark: '#C9B690', legs: '#5A6A7A', bun: true, earring: '#F2D27A', shoe: '#5A4A46', sole: '#2A2220', wet: true, shortHair: true, fringe: true, hairFade: '#4A3630' },
  nt_kakak_b: { skin: '#EDBC96', hair: '#3A2018', hairStyle: 'side', outfit: 'tee', top: '#8E2430', topDark: '#2F6F4F', legs: '#2F5A44', batik: '#8E2430|#E8C878|#2F6F4F', longHair: true, earring: '#F2D27A', shoe: '#7A2A30', sole: '#3A1418', shortHair: true, fringe: true, hairFade: '#3A2018' },
  nt_kakak: { skin: '#EDBC96', hair: '#3A2018', hairStyle: 'side', outfit: 'tee', top: '#9DB4C4', topDark: '#7E97A8', legs: '#4A5666', longHair: true, earring: '#F2D27A', shoe: '#5A4A46', sole: '#2A2220', shortHair: true, fringe: true, hairFade: '#3A2018' },
  nt_yosua_b: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#8E2430', topDark: '#2F6F4F', legs: '#2B2F3A', batik: '#8E2430|#E8C878|#2F6F4F', shoe: '#F4F6FA', sole: '#C8262E', shortHair: true, fringe: true, hairFade: '#4A3630' },
  nt_yosua: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#5F7F94', topDark: '#46647A', legs: '#2B2F3A', shoe: '#2A2A32', sole: '#E8E4DA', shortHair: true, quiff: true, hairFade: '#4A3630' },
  nt_yosua_w: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#5F7F94', topDark: '#46647A', legs: '#2B2F3A', shoe: '#2A2A32', sole: '#E8E4DA', wet: true, shortHair: true, quiff: true, hairFade: '#4A3630' },
  nt_yosua_j: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#5F7F94', topDark: '#46647A', legs: '#2B2F3A', jacket: '#8A4F26', jacketDark: '#5C3116', jacketBands: false, jacketSleeves: true, jacketStripe: '#F0DCAE', jacketOpen: true, shoe: '#2A2A32', sole: '#E8E4DA', shortHair: true, quiff: true, hairFade: '#4A3630' },
  nt_yosua_jw: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#5F7F94', topDark: '#46647A', legs: '#2B2F3A', jacket: '#8A4F26', jacketDark: '#5C3116', jacketBands: false, jacketSleeves: true, jacketStripe: '#F0DCAE', jacketOpen: true, shoe: '#2A2A32', sole: '#E8E4DA', wet: true, shortHair: true, quiff: true, hairFade: '#4A3630' },
  nt_kakek: { skin: '#C48A62', hair: '#ECECEA', hairStyle: 'round', outfit: 'tee', top: '#A8A88E', topDark: '#85856C', legs: '#5A5046', mustache: '#ECECEA', brow: '#D8D8D4', shoe: '#5A3A24', sole: '#2A1A10', shortHair: true, hairFade: '#D4B8A0' },
  nt_penjaga: { skin: '#B98060', hair: '#8E8E92', hairStyle: 'side', outfit: 'tee', top: '#F2EDE0', topDark: '#C9C0A8', legs: '#2E2A28', vest: '#2F4A3E', brow: '#6E6E72', specs: '#3A2A20', shoe: '#2A2220', sole: '#14100E', shortHair: true, hairFade: '#9A7A68' },
  nt_lady: { skin: '#E0AA82', hair: '#4A2E22', hairStyle: 'bob', outfit: 'tee', top: '#B8743A', topDark: '#8E5626', legs: '#4A3A34', earring: '#F2D27A', shoe: '#6A3A2A', sole: '#2A1A10' },
  nt_hamil: { skin: '#EBBE98', hair: '#2A1C14', hairStyle: 'bob', outfit: 'tee', top: '#5AA092', topDark: '#3E7E72', legs: '#3B4660', belly: 1.45, shoe: '#5A4A46', sole: '#2A2220' },
  nt_nenek: { skin: '#CF9A74', hair: '#E4E2DE', hairStyle: 'round', outfit: 'tee', top: '#9A6AA0', topDark: '#744A7A', legs: '#5A4A5E', bun: true, brow: '#C9C9C4', specs: '#7A4A2A', shoe: '#5A4A46', sole: '#2A2220', shortHair: true, fringe: true, hairFade: '#D8C8BC' },
  nt_ayah: { skin: '#C98E66', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#D9A23A', topDark: '#B5822A', legs: '#2B2F3A', shoe: '#3A2A22', sole: '#1E1612', shortHair: true, hairFade: '#4A3630' },
  nt_anak: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#D8442E', topDark: '#A8301E', legs: '#2E4A7A' },
  malaikat: { skin: '#FDEBDD', hair: '#F2E6C8', hairStyle: 'bob', outfit: 'gown', glasses: false },
  cowok_jelek: { skin: '#C98E66', hair: '#2A1C14', hairStyle: 'cap', outfit: 'tee', top: '#7A6A4A', topDark: '#5E503A', legs: '#3B3028', mustache: '#2A1C14' },
  cowok_ganteng: { skin: '#F0C8A0', hair: '#1B1E2B', hairStyle: 'side', outfit: 'suit', legs: '#1B1E2B' },
  gaethje: { skin: '#F0C098', hair: '#C8A050', hairStyle: 'spiky', outfit: 'tee', top: '#F0C098', topDark: '#F0C098', legs: '#B3262E' },
  abdulmanap: { skin: '#D8A87C', hair: '#6A6A72', hairStyle: 'round', outfit: 'tee', top: '#3A4A3E', topDark: '#2C3A30', legs: '#3B4660', mustache: '#6A6A72' },
  raka: { skin: '#F7CBA6', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'hoodie' },
  // EP029 "Misteri Dajjal": pemuda, rambut keriting/kusut (round = closest puffy hairstyle), satu mata
  // buta/rusak (blindEye, cloudy pale iris no catchlights), mark samar di dahi antara dua mata (reuses
  // `bindi` forehead-disc, muted brownish tone — NOT a bright/legible tattoo, per brief's "understated" rule)
  dajjal: { skin: '#C9A687', hair: '#241F1A', hairStyle: 'round', outfit: 'tee', top: '#3A342C', topDark: '#221E19', legs: '#1E1A17', blindEye: 1, bindi: '#4A3C2E', iris: '#6B4A2E', shoe: '#1E1A17', sole: '#120F0D' },
  // EP024 kite kid
  bocah_layang: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#F28C28', topDark: '#C96E15', legs: '#2E4A7A' },
  // EP019 medieval soldiers (Modena = blue/gold, Bologna = red/white); helmets via cinematic attach `helm`
  modena_soldier: { skin: '#E3AE86', hair: '#2A1C14', hairStyle: 'round', outfit: 'tee', top: '#2A4F9E', topDark: '#1D3A78', legs: '#5A4630', mustache: '#2A1C14' },
  modena_soldier2: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#E2B13C', topDark: '#B88A22', legs: '#2A4F9E' },
  bologna_soldier: { skin: '#EDBB94', hair: '#5A3B26', hairStyle: 'round', outfit: 'tee', top: '#B3262E', topDark: '#8A1C22', legs: '#D9D2C5' },
  patient: { skin: '#EDB98F', hair: '#4A3020', hairStyle: 'round', outfit: 'gown' },
  surgeon: { skin: '#DDA67D', hair: '#1B1E2B', hairStyle: 'cap', outfit: 'scrubs', mask: true },
  derek: { skin: '#EDBB94', hair: '#5A3B26', hairStyle: 'side', outfit: 'tee', top: '#6E8B74', topDark: '#4F6A56', legs: '#3B4660' },
  derek_gown: { skin: '#EDBB94', hair: '#5A3B26', hairStyle: 'side', outfit: 'gown' },
  doctor: { skin: '#C98E66', hair: '#1B1E2B', hairStyle: 'round', outfit: 'labcoat', glasses: true },
  raka_iss: { skin: '#F7CBA6', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#2B3F6B', topDark: '#1E2D50', legs: '#4A5A7A', patch: true },
  raka_suit: { skin: '#F7CBA6', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'suit', helmet: true, patch: true },
  crew: { skin: '#C98E66', hair: '#2A1C14', hairStyle: 'bob', outfit: 'tee', top: '#E86A5B', topDark: '#C24F42', legs: '#4A5A7A', patch: true },
  gage: { skin: '#EDBB94', hair: '#5A3B26', hairStyle: 'side', outfit: 'tee', top: '#E8E0CC', topDark: '#B9AE94', legs: '#4A3B2A' },
  pekerja: { skin: '#D9A17A', hair: '#2A1C14', hairStyle: 'round', outfit: 'tee', top: '#8B5E3C', topDark: '#6B4529', legs: '#3B3F4A', mustache: '#2A1C14' },
  pekerja2: { skin: '#E3AE86', hair: '#8A5A3B', hairStyle: 'spiky', outfit: 'tee', top: '#6E8B74', topDark: '#4F6A56', legs: '#3B3F4A' },
  rahmat: { skin: '#B9825C', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#E8772E', topDark: '#B85A1E', legs: '#3B3F4A', mask: true },
  relawan: { skin: '#C98E66', hair: '#2A1C14', hairStyle: 'spiky', outfit: 'tee', top: '#E8C23A', topDark: '#B8962A', legs: '#2B3346', mask: true },
  anak: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'bob', outfit: 'tee', top: '#7FC8FF', topDark: '#5A9FD6', legs: '#3B4660', mask: true },
  darto: { skin: '#B07A55', hair: '#E6E6E6', hairStyle: 'round', outfit: 'tee', top: '#4F6B5A', topDark: '#3B5245', legs: '#3B3F4A', mustache: '#DADADA' },
  dimas: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#DCE9F5', topDark: '#A9C4DE', legs: '#3B4660' },
  ibu: { skin: '#E3AE86', hair: '#8C4A5E', hairStyle: 'hijab', outfit: 'tee', top: '#C97C93', topDark: '#A85E75', legs: '#5A4A6A' },
  bapak: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#8B5E3C', topDark: '#6B4529', legs: '#3B3F4A', mustache: '#3A3A3A' },
  // SW05: Nisa (adik Dimas, 18-19) — lilac hijab, cream top; Dimas muda (flashback, seragam putih abu-abu)
  nisa: { skin: '#EDBC96', hair: '#B49AD8', hairStyle: 'hijab', outfit: 'tee', top: '#F3E7D3', topDark: '#D8C7AC', legs: '#6E5E92' },
  // sw18: Nisa wearing Ibu's spare maroon khimar (same cream top, so she still reads as Nisa next to Ibu's green daster)
  nisa_marun: { skin: '#EDBC96', hair: '#8C4A5E', hairStyle: 'hijab', outfit: 'tee', top: '#F3E7D3', topDark: '#D8C7AC', legs: '#6E5E92' },
  // sw18: campus lecturer
  dosen_sw18: { skin: '#C98E66', hair: '#2A2A2E', hairStyle: 'side', outfit: 'tee', top: '#4A6A8E', topDark: '#36506E', legs: '#2E3340', glasses: true },
  // sw18: minimarket cashier (red uniform)
  kasir_sw18: { skin: '#E3B088', hair: '#2A1C14', hairStyle: 'hijab', outfit: 'tee', top: '#C8102E', topDark: '#9A0C22', legs: '#2B2F3A' },
  // SW15: site / klinik / kos cast — Dimas in his orange safety vest, Agus (lime vest), Pak Darman the mandor,
  // the klinik doctor (bob hair, labcoat), Bu Sumi the kos owner (deep-green khimar, clearly apart from skin + mustard top)
  dimas_rompi: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#F28C28', topDark: '#D06F17', legs: '#3B4660' },
  dimas_rompi_helm: { skin: '#E9B48C', hair: '#1B1E2B', hatHair: true, hairStyle: 'side', outfit: 'tee', top: '#F28C28', topDark: '#D06F17', legs: '#3B4660' },
  agus_helm: { skin: '#C68A5E', hair: '#1B1E2B', hatHair: true, hairStyle: 'round', outfit: 'tee', top: '#B8D432', topDark: '#94AD22', legs: '#2B2F3A' },
  mandor_helm: { skin: '#B98060', hair: '#3A3A3A', hatHair: true, hairStyle: 'round', outfit: 'tee', top: '#2F5E9E', topDark: '#244A7E', legs: '#3B3F4A', mustache: '#2A2A2A' },
  pekerja_helm: { skin: '#D9A17A', hair: '#2A1C14', hatHair: true, hairStyle: 'round', outfit: 'tee', top: '#8B5E3C', topDark: '#6B4529', legs: '#3B3F4A', mustache: '#2A1C14' },
  dimas_sakit: { skin: '#E6B896', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#9FB3C8', topDark: '#7E93A8', legs: '#4A4F5E' },
  agus: { skin: '#C68A5E', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#B8D432', topDark: '#94AD22', legs: '#2B2F3A' },
  mandor: { skin: '#B98060', hair: '#3A3A3A', hairStyle: 'round', outfit: 'tee', top: '#2F5E9E', topDark: '#244A7E', legs: '#3B3F4A', mustache: '#2A2A2A' },
  dokter_klinik: { skin: '#EBBE98', hair: '#2A1C14', hairStyle: 'bob', outfit: 'labcoat', glasses: true },
  // SW16 (Ibu POV): Ibu with her gold necklace (wedding gift) over the maroon khimar; little Dimas (SD uniform, kids cast scale 0.62);
  // bank teller (navy khimar, white blouse), RS cashier (teal khimar, white blouse), pawnshop clerk (green uniform), bank guard
  ibu_kalung: { skin: '#E3AE86', hair: '#8C4A5E', hairStyle: 'hijab', outfit: 'tee', top: '#7E9C7A', topDark: '#5E7A5B', legs: '#4E5A4C', necklace: '#E8B83A' },
  dimas_sd: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#F6F6F3', topDark: '#C8CCD3', legs: '#B3262E' },
  teller: { skin: '#EBBE98', hair: '#1F3F7A', hairStyle: 'hijab', outfit: 'tee', top: '#F4F7FB', topDark: '#C9D3E0', legs: '#1F2A44' },
  kasir_rs: { skin: '#D9A17A', hair: '#2E7D7A', hairStyle: 'hijab', outfit: 'tee', top: '#F4F7FB', topDark: '#C9D3E0', legs: '#3B4660' },
  petugas_gadai: { skin: '#C98E66', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#2E7D4F', topDark: '#22603C', legs: '#2B2F3A' },
  satpam: { skin: '#C68A5E', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#F2F2EE', topDark: '#C9CED6', legs: '#1E2A4A', mustache: '#1B1E2B' },
  bu_sumi: { skin: '#D6A07A', hair: '#2F6B4F', hairStyle: 'hijab', outfit: 'tee', top: '#D9AE5A', topDark: '#B88E3E', legs: '#5A4632' },
  dimas_muda: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#F6F6F3', topDark: '#C8CCD3', legs: '#6A707C' },
  raka_futsal: { skin: '#F7CBA6', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#E5484D', topDark: '#B8363A', legs: '#1B1E2B' },
  teman1: { skin: '#C98E66', hair: '#2A1C14', hairStyle: 'round', outfit: 'tee', top: '#2E7BD0', topDark: '#1F5C9E', legs: '#1B1E2B' },
  teman2: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#F2C94C', topDark: '#C9A12E', legs: '#1B1E2B' },
  paramedis: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#F28C28', topDark: '#C96E15', legs: '#2B3346' },
  clive: { skin: '#F0C4A0', hair: '#C9C9C9', hairStyle: 'side', outfit: 'tee', top: '#8C3B4A', topDark: '#6A2A36', legs: '#3B4660', glasses: true },
  deborah: { skin: '#F3C9A8', hair: '#8A5A3B', hairStyle: 'bob', outfit: 'tee', top: '#E8A0B4', topDark: '#C97C93', legs: '#4A5A7A' },
  // SW03 keluarga besar (Generasi Sandwich)
  dimas_batik: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#3E5C8A', topDark: '#2A4266', legs: '#2B2F3A' },
  ibu_daster: { skin: '#E3AE86', hair: '#B98A5E', hairStyle: 'hijab', outfit: 'tee', top: '#7E9C7A', topDark: '#5E7A5B', legs: '#4E5A4C' },
  ibu_rs: { skin: '#E3AE86', hair: '#8C4A5E', hairStyle: 'hijab', outfit: 'tee', top: '#7E9C7A', topDark: '#5E7A5B', legs: '#4E5A4C' },
  // sw21: deep maroon khimar that still reads maroon (not coral) under the warm kitchen light; second outfit (cream) for the flashback years
  ibu_marun: { skin: '#E3AE86', hair: '#561530', hairStyle: 'hijab', outfit: 'tee', top: '#7E9C7A', topDark: '#5E7A5B', legs: '#4E5A4C' },
  ibu_marun2: { skin: '#E3AE86', hair: '#561530', hairStyle: 'hijab', outfit: 'tee', top: '#EFE2C6', topDark: '#CDBE9E', legs: '#4E5A4C' },
  bapak_koko: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#EDE6D6', topDark: '#C9BFA9', legs: '#3B3F4A', mustache: '#3A3A3A' },
  rina: { skin: '#EFC09A', hair: '#2A1A12', hairStyle: 'bob', outfit: 'tee', top: '#B8243C', topDark: '#8E1A2D', legs: '#2B1E26', glasses: false },
  om_hadi: { skin: '#D6A07A', hair: '#2A2A2A', hairStyle: 'round', outfit: 'tee', top: '#8A6A2E', topDark: '#6B5021', legs: '#2B2F3A', mustache: '#2A2A2A' },
  kevin: { skin: '#EFC5A0', hair: '#3A2418', hairStyle: 'spiky', outfit: 'tee', top: '#1F1F24', topDark: '#111114', legs: '#3B4660' },
  charles: { skin: '#F0C29C', hair: '#7A5232', hairStyle: 'side', outfit: 'tee', top: '#C8A14E', topDark: '#9C7A33', legs: '#3E5A86', mustache: '#7A5232' },
  charles_old: { skin: '#EBC1A0', hair: '#E9E6E0', hairStyle: 'round', outfit: 'tee', top: '#7E9AB8', topDark: '#5E7A98', legs: '#4A4F5C', glasses: true, mustache: '#E9E6E0' },
  host_tv: { skin: '#E3B48E', hair: '#2B2420', hairStyle: 'side', outfit: 'suit', top: '#2E3442', topDark: '#1E2330', legs: '#1E2330' },
  raka_kb: { skin: '#EDBB94', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#2E4A7A', topDark: '#1F3459', legs: '#2B2F3A' },
  nadia: { skin: '#F3C9A8', hair: '#3A2418', hairStyle: 'bob', outfit: 'tee', top: '#E8A0A8', topDark: '#C97C86', legs: '#F2EDE4' },
  ayah_kb: { skin: '#D6A07A', hair: '#8A8A8A', hairStyle: 'side', outfit: 'suit', top: '#3A3F4C', topDark: '#262A33', legs: '#262A33', mustache: '#5A5A5A' },
  mama_kb: { skin: '#E3AE86', hair: '#6B5A7E', hairStyle: 'hijab', outfit: 'tee', top: '#8E7AA8', topDark: '#6E5C88', legs: '#4A4058' },
  courthope: { skin: '#F0C4A0', hair: '#6B4A2E', hairStyle: 'side', outfit: 'suit', top: '#A8242E', topDark: '#7E1A22', legs: '#2B2F3A', mustache: '#6B4A2E' },
  inggris: { skin: '#EDBB94', hair: '#3A2418', hairStyle: 'cap', outfit: 'tee', top: '#C8463F', topDark: '#9C332E', legs: '#3B3F4A' },
  pria: { skin: '#E8B48E', hair: '#5A3A26', hairStyle: 'side', outfit: 'tee', top: '#3F7FBF', topDark: '#2D5F92', legs: '#3B4660', mustache: '#5A3A26' },
  pria_gown: { skin: '#E8B48E', hair: '#5A3A26', hairStyle: 'side', outfit: 'gown', mustache: '#5A3A26' },
  // ep028 lemon-juice robbers (Pittsburgh 1995)
  wheeler: { skin: '#8A5A3E', hair: '#16141A', hairStyle: 'round', outfit: 'hoodie', top: '#6E7A3A', topDark: '#55602B', legs: '#2F3A52', mustache: '#16141A' },
  johnson: { skin: '#9A6646', hair: '#1B1E2B', hairStyle: 'cap', outfit: 'tee', top: '#5A5F6E', topDark: '#444856', legs: '#26282E' },
  polisi: { skin: '#C98E66', hair: '#1C2B4A', hairStyle: 'cap', outfit: 'suit', top: '#2B4470', topDark: '#1C2E50', legs: '#1C2436' },
  sepupu: { skin: '#E6B58E', hair: '#1B1E2B', hairStyle: 'bob', outfit: 'tee', top: '#E7A23B', topDark: '#C27F1E', legs: '#4A5A7A' },
  // sw06 arisan relatives
  tante_sri: { skin: '#D9A47E', hair: '#2F7F7A', hairStyle: 'hijab', outfit: 'tee', top: '#E8D7B0', topDark: '#C7B488', legs: '#3E5E5A' },
  budhe_tini: { skin: '#C99472', hair: '#7A3B2E', hairStyle: 'hijab', outfit: 'tee', top: '#B5654A', topDark: '#8E4C36', legs: '#4A3A34' },
  om_joko: { skin: '#C48A62', hair: '#3A3A3A', hairStyle: 'side', outfit: 'tee', top: '#4F7A5E', topDark: '#3A5C46', legs: '#2B2F3A', mustache: '#2A2A2A', glasses: true },
  sinta: { skin: '#F0C7A4', hair: '#E9B9C8', hairStyle: 'hijab', outfit: 'tee', top: '#F6E1E6', topDark: '#DDBAC4', legs: '#8E6E86' },
  kevin_kemeja: { skin: '#EFC5A0', hair: '#3A2418', hairStyle: 'spiky', outfit: 'tee', top: '#2E3F5E', topDark: '#1F2C44', legs: '#2B2F3A' },
  // SW14 (Ditanya Gaji Pas Arisan): Pakde (host, batik), Bude (deep-green khimar, clearly apart from skin + mustard top), kids
  pakde_sw14: { skin: '#C48A62', hair: '#B8B8B8', hairStyle: 'round', outfit: 'tee', top: '#7A4A2A', topDark: '#5A3520', legs: '#2B2F3A', mustache: '#9A9A9A', glasses: true },
  bude_sw14: { skin: '#D9A47E', hair: '#2E5E46', hairStyle: 'hijab', outfit: 'tee', top: '#D9A23A', topDark: '#B5822A', legs: '#3E4A40' },
  kid_sw14a: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#E5484D', topDark: '#B8363A', legs: '#2E4A7A' },
  kid_sw14b: { skin: '#EDBC96', hair: '#3A2418', hairStyle: 'bob', outfit: 'tee', top: '#F2C94C', topDark: '#C9A12E', legs: '#6E5E92' },
  // EP022 Dashrath Manjhi (Gehlaur, Bihar): white kurta + dhoti, orange headcloth, bare feet
  dashrath: { skin: '#8A5A3C', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#F1ECE0', topDark: '#CFC6B2', legs: '#E6DECB', mustache: '#1B1E2B', turban: '#D9822B', kurta: true, barefoot: true },
  dashrath_old: { skin: '#835438', hair: '#D8D8D8', hairStyle: 'round', outfit: 'tee', top: '#EFEAE0', topDark: '#CBC3B0', legs: '#E2DAC8', mustache: '#E6E6E6', turban: '#E9E2D2', kurta: true, barefoot: true },
  falguni: { skin: '#93603F', hair: '#1B1E2B', hairStyle: 'bob', outfit: 'tee', top: '#E8B23A', topDark: '#C08E22', legs: '#C8402C', sari: '#C8402C', barefoot: true, bindi: '#B0122A' },
  warga1: { skin: '#7E5236', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#C9B48A', topDark: '#A8946A', legs: '#E2D8C2', mustache: '#1B1E2B', turban: '#B8462E', kurta: true, barefoot: true },
  warga2: { skin: '#9A6844', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#8FA27A', topDark: '#6F8460', legs: '#E2D8C2', mustache: '#8A8A8A', kurta: true, barefoot: true },
  warga3: { skin: '#8E5C3E', hair: '#1B1E2B', hairStyle: 'bob', outfit: 'tee', top: '#D9A03A', topDark: '#B0801E', legs: '#2E7F7A', sari: '#2E7F7A', barefoot: true, bindi: '#B0122A' },
  anak_desa1: { skin: '#8A5A3C', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#F4F4F0', topDark: '#CFD3D8', legs: '#2B4470' },
  anak_desa2: { skin: '#93603F', hair: '#1B1E2B', hairStyle: 'bob', outfit: 'tee', top: '#F4F4F0', topDark: '#CFD3D8', legs: '#2B4470' },
  // EP023 Wheat & Chessboard legend (ancient India court): raja = King Shirham (royal purple/gold, gold turban),
  // sissa = sage advisor (plain white/saffron, humble), bendahara = royal treasurer (green/brown robe)
  raja: { skin: '#D9A066', hair: '#2A1C14', hairStyle: 'round', outfit: 'tee', top: '#5B2CA0', topDark: '#3D1E70', legs: '#E8C877', mustache: '#1B1E2B', turban: '#E8C83D', kurta: true, barefoot: false },
  sissa: { skin: '#8A5A3C', hair: '#D8D8D8', hairStyle: 'round', outfit: 'tee', top: '#F1ECE0', topDark: '#CFC6B2', legs: '#E6DECB', mustache: '#C9C9C9', turban: '#E8772E', kurta: true, barefoot: true },
  bendahara: { skin: '#9A6844', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#4F6B4A', topDark: '#38502F', legs: '#C9B48A', mustache: '#1B1E2B', turban: '#8B5E3C', kurta: true, barefoot: true },
  // ep027 Reg Spiers (1964): Aussie javelin thrower in green-gold, his mate John McSorley, cargo handlers, Reg's daughter
  reg: { skin: '#EFBF96', hair: '#B8863E', hairStyle: 'side', outfit: 'tee', top: '#1F6B45', topDark: '#155034', legs: '#E0B23A' },
  reg_trav: { skin: '#EFBF96', hair: '#B8863E', hairStyle: 'side', outfit: 'tee', top: '#D9CBA8', topDark: '#B5A682', legs: '#3B3F4A' },
  reg_shirtless: { skin: '#F2B890', hair: '#B8863E', hairStyle: 'side', outfit: 'tee', top: '#F2B890', topDark: '#DDA27C', legs: '#3B3F4A' },
  mcsorley: { skin: '#F0C4A0', hair: '#3A2418', hairStyle: 'round', outfit: 'tee', top: '#8A3B3B', topDark: '#6A2A2A', legs: '#3B4660' },
  handler1: { skin: '#E3AE86', hair: '#2A1C14', hairStyle: 'cap', outfit: 'tee', top: '#3F5F8A', topDark: '#2C4566', legs: '#2B2F3A', mustache: '#2A1C14' },
  handler2: { skin: '#9A6844', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#C9A24A', topDark: '#A07E30', legs: '#3B3F4A', mustache: '#1B1E2B' },
  putri_reg: { skin: '#F3C9A8', hair: '#C9A050', hairStyle: 'bob', outfit: 'tee', top: '#F2A0B8', topDark: '#D27E98', legs: '#F2EDE4' },
  // ST02 'Lampu yang Kedip Tiap Jam 2 Pagi': Bayu (maba, kos), Sari (mahasiswi tingkat akhir), Bu Wati (ibu kos, maroon khimar), wisuda
  bayu: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#3D5478', topDark: '#2A3B58', legs: '#4A4A52' },
  bayu_panitia: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#22252C', topDark: '#15171C', legs: '#2B2F3A' },
  sari: { skin: '#F0C49E', hair: '#2A1A12', hairStyle: 'bob', outfit: 'tee', top: '#E2B85C', topDark: '#C29A3E', legs: '#5A4E6E' },
  sari_toga: { skin: '#F0C49E', hair: '#2A1A12', hairStyle: 'bob', outfit: 'tee', top: '#1F2230', topDark: '#14161F', legs: '#1F2230', sash: '#E0B848' },
  // st03 (Megengan): Bu Tinah (62) dusty-green khimar + beige daster, Bu Yati (50) dusty-blue khimar + mustard top
  bu_tinah: { skin: '#D9A47E', hair: '#7F9B86', hairStyle: 'hijab', outfit: 'tee', top: '#E4D2AE', topDark: '#C4B088', legs: '#6B4F3A' },
  bu_yati: { skin: '#DDAA84', hair: '#5B86C4', hairStyle: 'hijab', outfit: 'tee', top: '#D9A23A', topDark: '#B5822A', legs: '#4A3A34' },
  bu_wati: { skin: '#D2A07C', hair: '#7A2E3A', hairStyle: 'hijab', outfit: 'tee', top: '#5E8C6A', topDark: '#466C51', legs: '#4A3A30' },
  wis_m1: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#1F2230', topDark: '#14161F', legs: '#1F2230' },
  wis_m2: { skin: '#C98E66', hair: '#2A1C14', hairStyle: 'round', outfit: 'tee', top: '#1F2230', topDark: '#14161F', legs: '#1F2230' },
  wis_f1: { skin: '#EDBC96', hair: '#5A2A3A', hairStyle: 'hijab', outfit: 'tee', top: '#1F2230', topDark: '#14161F', legs: '#1F2230' },
  wis_f2: { skin: '#F2CBA6', hair: '#3A2418', hairStyle: 'bob', outfit: 'tee', top: '#1F2230', topDark: '#14161F', legs: '#1F2230' },
  dina: { skin: '#EDBB94', hair: '#3A2418', hairStyle: 'bob', outfit: 'tee', top: '#2F6FE0', topDark: '#1F52B3', legs: '#E9EEF6' }, // dp01 Deeportal reel
  // st01 'Chat Terakhir Bapak': Ilham (20, campus maroon tee / dark mourning shirt at home), Pak Darto (55, tukang ojek,
  // navy ojek jacket matching the jacket prop on the wall), Ilham's friends (hijab friend: teal khimar, clearly apart from skin/top)
  ilham: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#7A2E3A', topDark: '#5A2029', legs: '#2B2F3A' },
  ilham_rumah: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#2E3138', topDark: '#1F2127', legs: '#4A4038' },
  pakdarto: { skin: '#B07A55', hair: '#CFCFCF', hairStyle: 'round', outfit: 'tee', top: '#2E4366', topDark: '#22324E', legs: '#3B3F4A', mustache: '#D6D6D6' },
  teman_cewek: { skin: '#EDBC96', hair: '#2F6B8A', hairStyle: 'hijab', outfit: 'tee', top: '#F2E6D0', topDark: '#D8C7AC', legs: '#3E4A5E' },
  // sw17 'Surat yang Nggak Pernah Dikirim': Bapak with reading glasses (night letters), younger Bapak (flashback, darker hair),
  // Dimas SMP (white shirt + navy SMP trousers) and Dimas at the bengkel (grey tee, navy school trousers)
  bapak_kacamata: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#7A5A3E', topDark: '#5E452E', legs: '#3B3F4A', mustache: '#3A3A3A', specs: '#4A2E1A' },
  bapak_muda_sw17: { skin: '#C98E66', hair: '#2E2E30', hairStyle: 'round', outfit: 'tee', top: '#4F6B5A', topDark: '#3B5245', legs: '#3B3F4A', mustache: '#2A2A2A' },
  dimas_smp: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#F4F4EF', topDark: '#D6D6CE', legs: '#22305E' },
  // SW19 (Ojek Terakhir Malam Itu): Bapak in an oversized green ojol jacket (+ cloth mask / prescription in the pocket), at home in sarung
  bapak_ojol: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#3F7A45', topDark: '#2F5E35', legs: '#3B3F4A', mustache: '#3A3A3A', jacket: '#3F7A45', jacketDark: '#264A2B' },
  bapak_ojol_mask: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#3F7A45', topDark: '#2F5E35', legs: '#3B3F4A', mustache: '#3A3A3A', jacket: '#3F7A45', jacketDark: '#264A2B', mask: true, maskColor: '#3B4048' },
  bapak_ojol_resep: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#3F7A45', topDark: '#2F5E35', legs: '#3B3F4A', mustache: '#3A3A3A', jacket: '#3F7A45', jacketDark: '#264A2B', pocketPaper: true },
  bapak_sarung: { skin: '#C98E66', hair: '#7D7D7D', hairStyle: 'round', outfit: 'tee', top: '#EDE6D6', topDark: '#C9BFA9', legs: '#4C3B5E', mustache: '#3A3A3A' },
  // ST04 (Sarung Lebaran yang Selalu Kekecilan): Fajar (22), Fajar as a child (cast scale ~0.7), young Bapak (dark hair), Fajar in the too-short checked sarung (bare legs)
  fajar: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#4F7F8C', topDark: '#3A6371', legs: '#3B4660' },
  fajar_sarung: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#4F7F8C', topDark: '#3A6371', legs: '#E9B48C', sarungShort: '#8A5A2B', sarungDark: '#3A2410', sarungLight: '#D9C08A', sarungLen: 0.40 },
  tia_kecil: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'bob', outfit: 'tee', top: '#E86A8A', topDark: '#C24F6C', legs: '#3F5E92' }, // st05 Tia (9)
  fajar_kecil: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#E5B73B', topDark: '#BD9328', legs: '#2E4A7A' },
  bapak_muda: { skin: '#C98E66', hair: '#26262A', hairStyle: 'round', outfit: 'tee', top: '#7A8F6A', topDark: '#5F7350', legs: '#3B3F4A', mustache: '#1E1E20' },
  dimas_bengkel: { skin: '#E9B48C', hair: '#1B1E2B', hairStyle: 'side', outfit: 'tee', top: '#6F757D', topDark: '#545A61', legs: '#22305E' },
  // ST07 (Kurang Dua Puluh Tujuh Ribu): Ilham (22, anak kos) in a dusty-blue hoodie; Dodi (teman kos) in a mustard kaos + green checked sarung (bare lower legs)
  ilham_hoodie: { skin: '#E3AE86', hair: '#1B1E2B', hairStyle: 'side', outfit: 'hoodie', top: '#5E7391', topDark: '#44566F', legs: '#2B2F3A' },
  dodi: { skin: '#C98E66', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#D9A33A', topDark: '#B07F22', legs: '#C98E66', sarungShort: '#2F6B52', sarungDark: '#173A2C', sarungLight: '#A8D0B4', sarungLen: 0.62 },
  // ST06 (Puasa Bedug Dika): Dika (7, kid cast scale 0.72) + Mbah Kung (grey hair flattened for a peci attach, sarung)
  dika: { skin: '#E3A87E', hair: '#1B1E2B', hairStyle: 'round', outfit: 'tee', top: '#D9534F', topDark: '#B03E3B', legs: '#2E4A7A' },
  mbah_kung: { skin: '#B98458', hair: '#D5D5D5', hairStyle: 'underhat', noNape: true, outfit: 'tee', top: '#BFD3DC', topDark: '#98AEB9', legs: '#2F5D62', mustache: '#D0D0D0' },
  // ST08 "Selisih Rp1.500" (finance office, night): Rara (dusty-blue khimar), Pak Hendra (white shirt, specs), Bayu (with / without jacket), Mbak Lusi (olive khimar)
  st08_rara: { skin: '#EBBE98', hair: '#3F6E99', hairStyle: 'hijab', outfit: 'tee', top: '#F2E6D0', topDark: '#D2C2A6', legs: '#2B3346' },
  st08_hendra: { skin: '#C98E66', hair: '#6E6E72', hairStyle: 'round', outfit: 'tee', top: '#E8EEF4', topDark: '#B9C4D0', legs: '#2B2F3A', mustache: '#3A3A3A', specs: '#2A2A2E' },
  st08_bayu_jaket: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#46543F', topDark: '#323D2D', legs: '#3B4660', jacket: '#3E4A3A', jacketDark: '#2A3328', jacketBands: false },
  st08_bayu: { skin: '#D9A17A', hair: '#1B1E2B', hairStyle: 'spiky', outfit: 'tee', top: '#4A6B8A', topDark: '#36506E', legs: '#3B4660' },
  st08_lusi: { skin: '#E3AE86', hair: '#5E7434', hairStyle: 'hijab', outfit: 'tee', top: '#C9684F', topDark: '#A4503B', legs: '#3E3A44' },
  // ST09 "Kue dari Bu Maria" (gang kampung, Natal): Salsa (8, kid cast), Ibu Salsa (teal khimar), Bu Maria (60, grey bob, no hijab), Pak RT (peci, underhat)
  st09_salsa: { skin: '#E3AE86', hair: '#2A1C14', hairStyle: 'bob', outfit: 'tee', top: '#F2C14E', topDark: '#CF9E2E', legs: '#4A7AC2' },
  st09_ibu: { skin: '#E3AE86', hair: '#2E6B8A', hairStyle: 'hijab', outfit: 'tee', top: '#E8D7B0', topDark: '#C7B488', legs: '#6B4F3A' },
  st09_maria: { skin: '#EBC09C', hair: '#C4C4C8', hairStyle: 'bob', outfit: 'tee', top: '#A8473E', topDark: '#86362F', legs: '#4A3A44', specs: '#6A4A2A' },
  st09_rt: { skin: '#C68A5E', hair: '#7D7D7D', hairStyle: 'underhat', noNape: true, outfit: 'tee', top: '#8A5A2E', topDark: '#6B4521', legs: '#2B2F3A', mustache: '#3A3A3A' },
  istri_reg: { skin: '#EFC5A0', hair: '#5A3B26', hairStyle: 'bob', outfit: 'tee', top: '#5AA8C2', topDark: '#3E85A0', legs: '#2B2F3A' },
  // SW22: Bu Sumi at night (plum daster to the ankles + grey-blue zip jacket, same green khimar)
  sw22_bu_sumi: { skin: '#D6A07A', hair: '#2F6B4F', hairStyle: 'hijab', outfit: 'tee', top: '#7E4A72', topDark: '#5E3454', legs: '#7E4A72', jacket: '#6E5A52', jacketDark: '#54443E', jacketBands: false },
  // BENGIS ("Si Bengis dari Timur", content/series/bengis/character.md): Papuan Muay Thai fighter, dark-brown skin, short black hair.
  // On the ring: shirtless (top = skin), black Muay Thai shorts with a gold 'BENGIS' waistband, red gloves + white wraps, barefoot, stud earrings.
  bengis_ring: { skin: '#7A4A2E', hair: '#141416', hairStyle: 'round', outfit: 'tee', top: '#7A4A2E', topDark: '#7A4A2E', legs: '#7A4A2E', barefoot: true,
    shorts: '#141416', shortsBand: '#E0B23A', shortsText: 'BENGIS', gloves: '#C8161E', wraps: '#F4F4F0', earring: '#E6E8EE', blush: '#A0484A', iris: '#3A2414', shortHair: true, abs: '#5C3620', ear: '#8A5636' },
  // Off the ring: tilted black snapback (green-blue globe logo), oversized black tee with a white graffiti 'BENGIS' (teal accent),
  // silver chain + cross, white wristband (right), dark jeans, white sneakers; `_mic` = holding a hand mic below the mouth (arm pose 'mic')
  // walkout robe (ref clip2, generic patches only): royal-blue satin, cream shawl lapels, red cuffs w/ white piping, gold back print
  bengis_robe: { skin: '#7A4A2E', hair: '#141416', hairStyle: 'round', outfit: 'tee', top: '#7A4A2E', topDark: '#7A4A2E', legs: '#7A4A2E', barefoot: true,
    shorts: '#141416', shortsBand: '#E0B23A', shortsText: 'BENGIS', gloves: '#C8161E', wraps: '#F4F4F0', earring: '#E6E8EE', blush: '#A0484A', iris: '#3A2414', shortHair: true, abs: '#5C3620', ear: '#8A5636',
    robe: '#1F4FD8', robeLapel: '#EAD9A6', robeCuff: '#C8161E', robePatches: true, robeBack: 'BENGIS', robeBackSub: 'DARI TIMUR' },
  bengis_street: { skin: '#7A4A2E', hair: '#141416', hairStyle: 'round', hatHair: true, outfit: 'tee', top: '#17171A', topDark: '#17171A', legs: '#232B3D',
    tee: '#17171A', teeText: 'BENGIS', teeBack: 'DARI TIMUR', teeAccent: '#1FB8A6', chain: '#D9DDE3', chainCross: true, wristR: '#F6F6F2', snapback: '#121214', capLogo: true, capTilt: 0.2, capBack: true,
    shoe: '#26262C', sole: '#F4F4F2', ear: '#8A5636', earring: '#E6E8EE', blush: '#A0484A', iris: '#3A2414', shortHair: true },
  bengis_street_mic: { skin: '#7A4A2E', hair: '#141416', hairStyle: 'round', hatHair: true, outfit: 'tee', top: '#17171A', topDark: '#17171A', legs: '#232B3D',
    tee: '#17171A', teeText: 'BENGIS', teeBack: 'DARI TIMUR', teeAccent: '#1FB8A6', chain: '#D9DDE3', chainCross: true, wristR: '#F6F6F2', snapback: '#121214', capLogo: true, capTilt: 0.2, capBack: true,
    shoe: '#26262C', sole: '#F4F4F2', ear: '#8A5636', earring: '#E6E8EE', blush: '#A0484A', mic: true, iris: '#3A2414', shortHair: true },
  // bg01: the ODDLY narrator (ordinary guy: messy side hair, glasses, mustard sweater, studio headphones)
  bg_narrator: { skin: '#E6B58E', hair: '#2E2018', hairStyle: 'side', outfit: 'tee', top: '#D9983A', topDark: '#B4782A', legs: '#3B4660', specs: '#2A2430', headphones: '#23262F', iris: '#4A2E1A' },
  // SW23: Pak Wahyu (Dimas' boss, kepala cabang PT KALTIM Balikpapan): light-blue office shirt, dark trousers, greying hair, glasses
  sw23_pak_wahyu: { skin: '#C8916A', hair: '#4A4A50', hairStyle: 'round', outfit: 'tee', top: '#BFD6EA', topDark: '#93B2CC', legs: '#2B2F3A', mustache: '#3A3A3E', specs: '#2A2A2E' },
};

type Pose = { t: V3; pole: V3; abs?: boolean };
export const ARM_POSES: Record<string, Pose> = {
  rest: { t: [0.3, -0.02, -0.55], pole: [0.3, 1, -0.2] },
  relaxed: { t: [0.29, -0.1, -0.5], pole: [0.4, 1, -0.3] },
  hold_head: { t: [0.285, -0.07, 0.33], pole: [1, 0.25, -0.7] },
  // sw10: phone held to the ear — hand just outside the hijab, behind the cheek line, elbow out/down (phone attach sits between hand and head)
  phone_ear: { t: [0.32, -0.03, 0.2], pole: [1, 0.1, -1] },
  forehead: { t: [0.03, -0.3, 0.43], pole: [1, 0, -0.7] },
  temple: { t: [0.27, -0.13, 0.36], pole: [1, 0.2, -0.6] },
  chin: { t: [0.03, -0.27, 0.12], pole: [1, 0.4, -1] },
  cross: { t: [-0.06, -0.22, -0.16], pole: [1, 0.6, -0.6] },
  surprised: { t: [0.4, -0.2, 0.1], pole: [1, 0.6, -1] },
  point_side: { t: [0.66, -0.3, 0.17], pole: [0, 1, -1] },
  point_up: { t: [0.38, -0.3, 0.55], pole: [1, 1, -0.2] },
  point_cam: { t: [0.2, -0.58, 0.12], pole: [1, 0.5, -1] },
  present: { t: [0.48, -0.32, -0.12], pole: [0.5, 1, -1] },
  wave: { t: [0.42, -0.1, 0.4], pole: [1, 0.6, -0.6] },
  thumbs: { t: [0.18, -0.38, -0.02], pole: [1, 0.5, -1] },
  hips: { t: [0.3, 0.04, -0.33], pole: [1, 0.2, 0] },
  shrug: { t: [0.4, -0.18, -0.2], pole: [1, 0.5, -1] },
  fist_up: { t: [0.3, -0.25, 0.5], pole: [1, 0.6, -0.6] },
  chill: { t: [0.2, 0.1, 0.42], pole: [1, -0.2, 0.4] },
  chest: { t: [0.05, -0.2, -0.06], pole: [1, 0.4, -0.6] },
  look_hands: { t: [0.12, -0.36, 0.05], pole: [1, 0.4, -1] },
  // sw14: seated, hands resting on the thighs (holding a glass/cup low, clear of the face)
  lap: { t: [0.13, -0.3, -0.33], pole: [1, 0.3, -0.2] },
  keys: { t: [0.17, -0.42, -0.02], pole: [1, 0.3, -1] },
  cpr: { t: [0.03, -0.4, -0.3], pole: [1, 0.2, -0.3] },
  hug: { t: [-0.08, -0.36, -0.02], pole: [1, 0.5, -0.4] },
  // EP022 hammer + chisel work, water jar carried on the head
  hammer_up: { t: [0.24, -0.12, 0.52], pole: [1, 0.3, -0.4] },
  hammer_hit: { t: [0.1, -0.52, -0.04], pole: [1, 0.4, -1] },
  chisel: { t: [0.06, -0.5, 0.04], pole: [1, 0.3, -1] },
  carry_head: { t: [0.12, -0.04, 0.6], pole: [1, 0.3, -0.2] },
  // BENGIS: Muay Thai guard (gloves in front of the chest/chin, elbows tucked); hand mic just below the mouth
  guard: { t: [0.12, -0.33, 0.02], pole: [1, 0.2, -1] },
  mic: { t: [0.07, -0.3, 0.04], pole: [1, 0.3, -1] },
  jab: { t: [-0.02, -0.62, 0.1], pole: [1, 0.2, -1] },
};

//               browZ  browRot eyes  smile frown open round  [lid skew arc]  (optional extras, default 0:
//               lid = heavy upper-lid line, skew = one-sided crooked smile + raised brow, arc = eyes squeezed into ^ ^ arcs)
export const EXPRESSIONS: Record<string, number[]> = {
  neutral: [0.0, 0.0, 1.0, 0.75, 0, 0, 0],
  happy: [0.01, 0.0, 0.85, 1.1, 0, 0, 0],
  talk: [0.006, 0.0, 1.0, 0.8, 0, 0, 0],
  confused: [0.012, 0.18, 1.0, 0.35, 0, 0, 0],
  pain: [0.01, 0.38, 0.35, 0.85, 1, 0.45, 0],
  worried: [0.012, 0.3, 0.9, 0.6, 1, 0, 0],
  surprised: [0.04, 0.05, 1.28, 0.0, 0, 1.0, 1],
  thinking: [0.022, -0.12, 0.95, 0.45, 0, 0, 0],
  smirk: [0.008, 0.0, 0.9, 0.95, 0, 0, 0],
  cry: [0.012, 0.42, 0.22, 0.95, 1, 0.95, 0],
  shock: [0.05, 0.0, 1.45, 0.0, 0, 1.15, 1],
  proud: [0.014, -0.06, 0.55, 1.3, 0, 0.0, 0],
  // BENGIS sheet (use the optional extras): smug = heavy-lidded half-closed eyes + flat smile; crooked = one-sided smirk;
  // talkmid = static mid-open talking mouth; shout = angry brows + wide open mouth; laughbig = ^ ^ eyes + wide open grin
  smug: [0.0, -0.06, 0.5, 0.62, 0, 0, 0, 1, 0.2, 0],
  crooked: [0.008, 0.0, 0.92, 0.9, 0, 0, 0, 0, 1, 0],
  talkmid: [0.008, 0.0, 1.0, 0.9, 0, 0.42, 0],
  shout: [-0.01, -0.44, 0.9, 1.0, 1, 1.15, 0],
  laughbig: [0.024, 0.06, 1.0, 1.4, 0, 0.95, 0, 0, 0, 1],
  // bg01: tough = half-closed heavy lids + low brows + turned-down mouth (acting hard); glare = narrowed eyes, brows down
  tough: [-0.004, -0.22, 0.52, 0.5, 1, 0, 0, 1, 0, 0],
  // bg01: furious = brows slammed down, eyes wide open under them, teeth-gritted frown (new angry lines)
  furious: [-0.02, -0.52, 0.88, 0.22, 1, 0.12, 0],
  // panik = frozen in fear: huge eyes, slanted brows kept under the fringe, small round mouth
  panik: [-0.012, 0.3, 1.3, 0.1, 0, 0.5, 1],
  glare: [-0.012, -0.36, 0.7, 0.42, 1, 0, 0, 0.7, 0, 0],
  sad: [0.01, 0.34, 0.7, 0.6, 1, 0, 0],
  softsmile: [0.006, 0.16, 0.72, 0.95, 0, 0, 0],
  angry: [-0.006, -0.34, 0.82, 0.25, 1, 0, 0],
  yell: [-0.004, -0.3, 0.95, 0.2, 1, 0.9, 0],
  laugh: [0.012, 0.04, 0.3, 1.35, 0, 0.75, 0],
  // ep024 additions
  curious: [0.03, -0.08, 1.12, 0.6, 0, 0.12, 1],
  awe: [0.04, 0.08, 1.2, 0.85, 0, 0.45, 1],
  scared: [0.035, 0.32, 1.3, 0.1, 1, 0.55, 0],
  relieved: [0.008, 0.22, 0.5, 1.05, 0, 0.1, 0],
  determined: [-0.004, -0.2, 0.85, 0.7, 0, 0, 0],
  wince: [0.0, 0.3, 0.15, 0.4, 1, 0.25, 0],
  // nt01: singing with the eyes shut (mouth size comes from the `sing` track), breaking voice, smile through tears, eyes filling up
  singshut: [0.03, 0.24, 0.07, 1.0, 0, 0, 0],
  singcry: [0.014, 0.44, 0.2, 0.75, 0, 0, 0],
  tearsmile: [0.012, 0.32, 0.72, 0.8, 0, 0, 0],
  welling: [0.016, 0.36, 0.95, 0.55, 1, 0, 0],
  unconscious: [0.0, 0.08, 0.02, 0.45, 1, 0.08, 0],
};

const M4 = () => new THREE.Matrix4();
const T = (x: number, y: number, z: number) => M4().makeTranslation(x, y, z);
const Rx = (a: number) => M4().makeRotationX(a);
const Ry = (a: number) => M4().makeRotationY(a);
const Rz = (a: number) => M4().makeRotationZ(a);
const S = (x: number, y: number, z: number) => M4().makeScale(x, y, z);
const mul = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.multiply(b), M4());

export function solveArm(side: 'L' | 'R', target: V3, pole: V3) {
  const sx = side === 'L' ? 1 : -1;
  const Sv = new THREE.Vector3(sx * SHOULDER[0], SHOULDER[1], SHOULDER[2]);
  const v = new THREE.Vector3(...target).sub(Sv);
  const d = Math.max(Math.abs(L1 - L2) + 1e-3, Math.min(v.length(), L1 + L2 - 1e-3));
  const t = v.clone().normalize();
  const a = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  const P = new THREE.Vector3(...pole);
  let p = P.clone().sub(t.clone().multiplyScalar(P.dot(t)));
  if (p.length() < 1e-5) p = new THREE.Vector3(0, 1, 0).sub(t.clone().multiplyScalar(t.y));
  p.normalize();
  const u = t.clone().multiplyScalar(Math.cos(a)).add(p.clone().multiplyScalar(Math.sin(a)));
  const E = u.clone().multiplyScalar(L1);
  const f = t.clone().multiplyScalar(d).sub(E).normalize();
  const Z = u.clone().negate();
  let y = f.clone().sub(u.clone().multiplyScalar(f.dot(u)));
  if (y.length() < 1e-5) y = p.clone();
  y.normalize();
  const X = y.clone().cross(Z);
  const R = M4().makeBasis(X, y, Z);
  const beta = Math.atan2(f.dot(y), f.dot(u));
  return { R, beta };
}

export type CharPose = {
  root: V3;
  yaw: number;
  lying: boolean;
  hipsZ: number;
  sway: number;
  lean: [number, number];
  breath: number;
  neck: [number, number]; // yaw, pitch
  head: [number, number]; // roll, nod
  arms: Record<'L' | 'R', { t: V3; pole: V3; finger: number }>;
  legs: Record<'L' | 'R', [number, number]>; // thigh, knee
  /** bg01 roundhouse: extra hip angles per leg [abduction about the forward axis, lift], default 0 */
  legsX?: Record<'L' | 'R', [number, number, number?]>; // [abduction, lift, nt02: knee splay about the vertical]
  face: { browZ: number; browRot: number; eyes: number; smile: number; frown: number; open: number; round: number; eyeOff: [number, number]; lid?: number; skew?: number; arc?: number; vis?: { h: number; w: number; r: number; te: number; to: number } | null; asym?: number; cheek?: number; gaze?: [number, number] };
  /** optional torso twist (rad, about the spine axis; negative = left shoulder forward) */
  twist?: number;
  xray: number; // 0 opaque .. 1 x-ray
  elder: number; // 0 young .. 1 grandpa costume
  brainGlow: number;
  brainColor: string;
};

/** Local matrices of every rig node (parent space). */
export function fk(p: CharPose) {
  const m: Record<string, THREE.Matrix4> = {};
  m.root = mul(T(...p.root), Rz(p.yaw), p.lying ? Rx(-Math.PI / 2) : M4());
  m.hips = mul(T(0, 0, p.hipsZ), Rz(p.sway));
  m.spine = mul(Rz(p.twist ?? 0), Ry(p.lean[1]), Rx(-p.lean[0]));
  m.breath = mul(Rx(0.012 * p.breath), S(1, 1, 1 + 0.012 * p.breath));
  m.chest = T(0, 0, 0.5);
  m.neck = mul(T(0, 0, 0.02), Rz(p.neck[0] * 0.75), Rx(p.neck[1] * 0.7));
  m.head = mul(T(0, 0, 0.045), Ry(p.head[0]), Rx(p.head[1]), S(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE));
  m.headC = T(0, 0, 0.21);
  for (const side of ['L', 'R'] as const) {
    const sx = side === 'L' ? 1 : -1;
    const a = p.arms[side];
    const { R, beta } = solveArm(side, a.t, a.pole);
    m[`sh${side}`] = mul(T(sx * SHOULDER[0], SHOULDER[1], SHOULDER[2]), R);
    m[`el${side}`] = mul(T(0, 0, -L1), Rx(beta));
    m[`hand${side}`] = T(0, 0, -L2);
    m[`hip${side}`] = p.legsX ? mul(T(sx * 0.1, 0, -0.02), Rx(p.legsX[side][1]), Ry(p.legsX[side][0]), Rz(p.legsX[side][2] ?? 0), Rx(p.legs[side][0])) : mul(T(sx * 0.1, 0, -0.02), Rx(p.legs[side][0]));
    m[`knee${side}`] = mul(T(0, 0, -0.37), Rx(p.legs[side][1]));
    m[`ankle${side}`] = T(0, 0, -0.34);
  }
  return m;
}

const PARENT: Record<string, string | null> = {
  root: null, hips: 'root', spine: 'hips', breath: 'spine', chest: 'breath', neck: 'chest', head: 'neck', headC: 'head',
  shL: 'chest', elL: 'shL', handL: 'elL', shR: 'chest', elR: 'shR', handR: 'elR',
  hipL: 'hips', kneeL: 'hipL', ankleL: 'kneeL', hipR: 'hips', kneeR: 'hipR', ankleR: 'kneeR',
};

export function worldOf(local: Record<string, THREE.Matrix4>, node: string): THREE.Matrix4 {
  const chain: string[] = [];
  let n: string | null = node;
  while (n) {
    chain.unshift(n);
    n = PARENT[n];
  }
  return chain.reduce((acc, k) => acc.multiply(local[k]), M4());
}

// ------------------------------------------------------------------ actor
export type ActorCfg = {
  id: string; look?: string; set: string; pos?: number[]; facing?: number; posture?: string; brain?: boolean;
  init?: { L?: string; R?: string; expr?: string };
  timeline?: Array<Record<string, any>>;
  /** ep024 opt-in "life": idle breathing everywhere, auto-blinks, subtle head drift, overshoot gestures.
   *  true or { blink?: boolean; head?: number (amp rad); overshoot?: boolean; breath?: number } */
  life?: boolean | { blink?: boolean; head?: number; overshoot?: boolean; breath?: number };
  /** keyframed choreography (BENGIS shadowbox): sample every frame (no 'on twos') and no idle hip sway, so planted feet don't slide */
  smooth?: boolean;
};

type ArmVal = { t: V3; pole: V3; finger: number };

export class ActorAnim {
  look: Look;
  lying: boolean;
  floating = false;
  sitting = false;
  kneeling = false;
  floorSit = false; // sw17: sitting on the floor, legs stretched forward (seat = hip height, ~0.13)
  seat = 0.44;
  root: Track<number[]>;
  yaw: Track<number>;
  hipsZ: Track<number>;
  arms: Record<'L' | 'R', { t: Track<number[]>; pole: Track<number[]>; finger: Track<number> }>;
  legs: Record<'L' | 'R', { th: Track<number>; kn: Track<number> }>;
  legsX?: Record<'L' | 'R', { ab: Track<number>; li: Track<number>; sp?: Track<number> }>; // bg01: only created when a `key` event carries legsX
  face: Record<string, Track<number>> = {};
  blink = new Track<number>(1);
  talk = new Track<number>(0);
  talkNod = new Track<number>(0);
  neck = new Track<number[]>([0, 0]);
  head = new Track<number[]>([0, 0]);
  lean = new Track<number[]>([0, 0]);
  twist = new Track<number>(0);
  xray = new Track<number>(0);
  elder = new Track<number>(0);
  shivers: Array<[number, number, number]> = [];
  brainGlow = new Track<number>(0);
  brainColor = new Track<number>(0); // index into colors (step)
  colors: string[] = ['#7FC8FF'];
  idle: Array<[number, number]> = [];
  sitAmt: Track<number> | null = null; // sw06: animated sit<->stand (only set by 'stand'/'sit' events)
  armState: Record<'L' | 'R', ArmVal>;
  exprState = 'neutral';
  vis: Array<[number, number[] | null]> | null = null;
  perf: number[][] | null = null;
  private perfAt(f: number): number[] {
    const k = this.perf; if (!k || !k.length) return [0, 0, 0, 1, 0, 0, 0, 0, 0, 0];
    const x = Math.max(0, Math.min(k.length - 1, f)), i = Math.floor(x), b = k[Math.min(k.length - 1, i + 1)]; return k[i].map((v, j) => v + (b[j] - v) * (x - i));
  }
  private visAt(f: number) {
    const k = this.vis; if (!k || !k.length || f < k[0][0]) return null;
    let i = 0; while (i < k.length - 1 && k[i + 1][0] <= f) i++;
    const a = k[i], b = k[Math.min(i + 1, k.length - 1)]; if (!a[1]) return null;
    const v = b[1] ?? a[1]; const u = b[0] > a[0] ? Math.min(1, (f - a[0]) / (b[0] - a[0])) : 0; const e = u * u * (3 - 2 * u); const m = (j: number) => a[1]![j] + (v[j] - a[1]![j]) * e;
    return { h: b[1] ? m(0) : a[1][0] * (1 - e), w: m(1), r: m(2), te: m(3), to: m(4) };
  }
  life: { blink: boolean; head: number; overshoot: boolean; breath: number } | null = null;

  constructor(public cfg: ActorCfg, public origin: V3, public point: (spec: any, frame?: number) => THREE.Vector3) {
    this.look = LOOKS[cfg.look ?? 'raka'] ?? LOOKS.raka;
    this.lying = cfg.posture === 'lying';
    this.floating = cfg.posture === 'float';
    this.sitting = cfg.posture === 'sit';
    this.kneeling = cfg.posture === 'kneel';
    this.floorSit = cfg.posture === 'floor';
    this.seat = (cfg as any).seat ?? 0.44;
    const p = cfg.pos ?? [0, 0, 0];
    const start: V3 = [origin[0] + (p[0] ?? 0), origin[1] + (p[1] ?? 0), origin[2] + (p[2] ?? 0)];
    this.root = new Track<number[]>(start);
    this.yaw = new Track<number>(((cfg.facing ?? 0) * Math.PI) / 180);
    this.hipsZ = new Track<number>(HIP_Z);
    const restL = this.resolve('L', this.lying ? 'relaxed' : 'rest');
    const restR = this.resolve('R', this.lying ? 'relaxed' : 'rest');
    this.armState = { L: restL, R: restR };
    this.arms = {
      L: { t: new Track<number[]>(restL.t), pole: new Track<number[]>(restL.pole), finger: new Track<number>(0) },
      R: { t: new Track<number[]>(restR.t), pole: new Track<number[]>(restR.pole), finger: new Track<number>(0) },
    };
    this.legs = { L: { th: new Track(0), kn: new Track(0) }, R: { th: new Track(0), kn: new Track(0) } };
    const n = EXPRESSIONS.neutral;
    ['browZ', 'browRot', 'eyes', 'smile', 'frown', 'open', 'round', 'lid', 'skew', 'arc'].forEach((k, i) => (this.face[k] = new Track<number>(n[i] ?? 0)));
    if (cfg.life) {
      const l = typeof cfg.life === 'object' ? cfg.life : {};
      this.life = { blink: l.blink !== false, head: l.head ?? 0.045, overshoot: l.overshoot !== false, breath: l.breath ?? 1.4 };
      if (this.life.blink) { // natural blink rhythm (2–4.5 s, occasional double blink)
        const r = rng(cfg.id.length * 31 + 7);
        for (let b = 8 + Math.floor(r() * 30); b < 9000; b += 60 + Math.floor(r() * 75)) {
          this.blink.set(b, 1); this.blink.set(b + 2, 0.06); this.blink.set(b + 5, 1);
          if (r() < 0.18) { this.blink.set(b + 8, 0.1); this.blink.set(b + 11, 1); b += 11; }
        }
      }
    }
    const init = cfg.init ?? {};
    if (init.L) this.arm('L', init.L, 0, 0);
    if (init.R) this.arm('R', init.R, 0, 0);
    if (init.expr) this.expression(init.expr, 0, 0);
    for (const ev of [...(cfg.timeline ?? [])].sort((a, b) => a.at - b.at)) this.event(ev);
  }

  resolve(side: 'L' | 'R', pose: string | Pose, offset: V3 = [0, 0, 0]): ArmVal {
    const P = typeof pose === 'string' ? ARM_POSES[pose] : pose;
    if (!P) throw new Error(`unknown arm pose ${pose}`);
    const sx = side === 'L' ? 1 : -1;
    const t: V3 = P.abs ? P.t : [sx * P.t[0], P.t[1], P.t[2]];
    const pole: V3 = P.abs ? P.pole : [sx * P.pole[0], P.pole[1], P.pole[2]];
    return { t: [t[0] + offset[0], t[1] + offset[1], t[2] + offset[2]], pole, finger: typeof pose === 'string' && pose.startsWith('point') ? 1 : 0 };
  }

  arm(side: 'L' | 'R', pose: string | Pose, frame: number, trans = 8, offset: V3 = [0, 0, 0]) {
    const a = this.arms[side];
    const prev = this.armState[side];
    a.t.set(frame, prev.t);
    a.pole.set(frame, prev.pole);
    a.finger.set(frame, prev.finger);
    const nv = this.resolve(side, pose, offset);
    const e = this.life?.overshoot && trans >= 5 ? 'outBack' : undefined; // ep024: eased gesture with a small overshoot
    a.t.set(frame + trans, nv.t, e);
    a.pole.set(frame + trans, nv.pole);
    a.finger.set(frame + trans, nv.finger);
    this.armState[side] = nv;
  }

  expression(name: string, frame: number, trans = 5) {
    const keys = ['browZ', 'browRot', 'eyes', 'smile', 'frown', 'open', 'round', 'lid', 'skew', 'arc'];
    const prev = EXPRESSIONS[this.exprState];
    const next = EXPRESSIONS[name];
    if (!next) throw new Error(`unknown expression ${name}`);
    keys.forEach((k, i) => {
      this.face[k].set(frame, prev[i] ?? 0);
      this.face[k].set(frame + trans, next[i] ?? 0);
    });
    this.exprState = name;
  }

  chestWorld(frame: number) {
    const local = fk(this.poseAt(frame));
    return worldOf(local, 'chest');
  }

  event(ev: Record<string, any>) {
    const f = ev.at as number;
    const tr = ev.trans ?? 8;
    switch (ev.do) {
      case 'idle': {
        this.idle.push([f, ev.until ?? 1e9]);
        const r = rng(ev.seed ?? 3);
        let b = f + 15 + Math.floor(r() * 35);
        while (b < (ev.until ?? f + 2000) - 5 && b < f + 3000) {
          this.blink.set(b, 1);
          this.blink.set(b + 2, 0.08);
          this.blink.set(b + 4, 1);
          b += 55 + Math.floor(r() * 55);
        }
        break;
      }
      case 'arms':
        if (ev.L) this.arm('L', ev.L, f, tr);
        if (ev.R) this.arm('R', ev.R, f, tr);
        break;
      case 'expr':
        this.expression(ev.name, f, ev.trans ?? 5);
        break;
      case 'look':
        this.neck.set(f, this.neck.last());
        this.neck.set(f + tr, [ev.yaw ?? 0, ev.pitch ?? 0]);
        break;
      case 'look_at': {
        const local = this.chestWorld(f + tr).invert();
        const p = this.point(ev.target, f + tr).applyMatrix4(local).sub(HEAD_C);
        const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(p.x, -p.y)));
        const pitch = Math.max(-0.6, Math.min(0.6, Math.atan2(p.z, Math.hypot(p.x, p.y))));
        this.neck.set(f, this.neck.last());
        this.neck.set(f + tr, [yaw, pitch]);
        break;
      }
      case 'tilt':
        this.head.set(f, this.head.last());
        this.head.set(f + tr, [ev.roll ?? 0, ev.nod ?? 0]);
        break;
      case 'key': {
        // raw keyframe on any body channel (choreography builders): root [x,y] (set-local m), yaw (deg), hipsZ, legs {L:[th,kn],R},
        // arms {L:{t,pole},R} (resolved chest-local, no mirroring), lean [fwd,side], twist, neck [yaw,pitch]; e = easing of the segment ending here
        const e = ev.e as string | undefined;
        if (ev.root) { const o = this.origin; this.root.set(f, [o[0] + ev.root[0], o[1] + ev.root[1], this.root.last()[2]], e); }
        if (ev.yaw !== undefined) this.yaw.set(f, (ev.yaw * Math.PI) / 180, e);
        if (ev.hipsZ !== undefined) this.hipsZ.set(f, ev.hipsZ, e);
        for (const s of ['L', 'R'] as const) {
          if (ev.legs?.[s]) { this.legs[s].th.set(f, ev.legs[s][0], e); this.legs[s].kn.set(f, ev.legs[s][1], e); }
          if (ev.legsX?.[s]) { // bg01 roundhouse: legsX {L:[abduction, lift]}
            this.legsX ??= { L: { ab: new Track(0), li: new Track(0) }, R: { ab: new Track(0), li: new Track(0) } };
            this.legsX[s].ab.set(f, ev.legsX[s][0], e); this.legsX[s].li.set(f, ev.legsX[s][1], e); if (ev.legsX[s][2] !== undefined) (this.legsX[s].sp ??= new Track(0)).set(f, ev.legsX[s][2], e);
          }
          if (ev.arms?.[s]) {
            const a = ev.arms[s]; this.arms[s].t.set(f, a.t, e); this.arms[s].pole.set(f, a.pole, e); this.arms[s].finger.set(f, a.finger ?? 0, e);
            this.armState[s] = { t: a.t, pole: a.pole, finger: a.finger ?? 0 };
          }
        }
        if (ev.lean) this.lean.set(f, ev.lean, e);
        if (ev.twist !== undefined) this.twist.set(f, ev.twist, e);
        if (ev.neck) this.neck.set(f, ev.neck, e);
        break;
      }
      case 'lean':
        this.lean.set(f, this.lean.last());
        this.lean.set(f + tr, [ev.fwd ?? 0, ev.side ?? 0]);
        if (ev.twist !== undefined) { this.twist.set(f, this.twist.at(f)); this.twist.set(f + tr, ev.twist); }
        break;
      case 'talk': {
        const r = rng(ev.seed ?? 1);
        let t = f;
        while (t < ev.until) {
          this.talk.set(t, (0.35 + 0.65 * r()) * (ev.strength ?? 1));
          t += 3 + Math.floor(r() * 3);
          this.talk.set(t, 0.1);
          t += 2 + Math.floor(r() * 2);
        }
        this.talk.set(ev.until + 2, 0);
        for (let k = 0, fr = f; fr < ev.until; fr += 18, k++) this.talkNod.set(fr, 0.05 * (k % 2 ? 1 : -0.4));
        this.talkNod.set(ev.until + 6, 0);
        break;
      }
      case 'speak': {
        // ep024: mouth flap from VO word timings. words: [[f0, f1, amp?], ...] scene-local frames
        // (builder: lead + word.start*fps). Syllable-ish open/close inside each word, closed between words.
        const r = rng(ev.seed ?? 5);
        for (const w of ev.words ?? []) {
          const [a, b] = w; const amp = (w[2] ?? 1) * (ev.strength ?? 1);
          this.talk.set(Math.max(0, a - 1), 0.05);
          for (let t = a; t < b - 1; t += 3 + Math.floor(r() * 2)) { this.talk.set(t + 1, (0.45 + 0.55 * r()) * amp); this.talk.set(t + 3, 0.15 * amp); }
          this.talk.set(b + 1, 0.03);
        }
        if (ev.nod !== false) for (const [k, w] of (ev.words ?? []).entries()) if (k % 3 === 0) { this.talkNod.set(w[0], 0); this.talkNod.set(w[0] + 5, 0.035 * (k % 2 ? 1 : -1)); this.talkNod.set(w[0] + 12, 0); }
        break;
      }
      case 'perf': // whole-face acting (tools/facial.py): one row per frame [browZ, browRot, asym, eyes*, nod, yaw, roll, gazeX, gazeY, cheek]
        this.perf = ev.keys ?? null;
        break;
      case 'viseme': // articulated lips (tools/viseme.py): keys [[frame, [h, w, round, teeth, tongue] | null], ...]
        this.vis = [...(this.vis ?? []), ...(ev.keys ?? [])].sort((a: any, b: any) => a[0] - b[0]);
        break;
      case 'sing': // nt01: sustained mouth: keys [[frame, open], ...]
        for (const [t, v] of ev.keys ?? []) this.talk.set(t, v);
        break;
      case 'drift': {
        // zero-g glide: no stepping, optional slow spin
        const o = this.origin;
        const cur = this.root.at(f) as V3;
        const to = ev.to ?? [cur[0] - o[0], cur[1] - o[1]];
        this.root.set(f, cur);
        this.root.set(ev.until, [o[0] + to[0], o[1] + to[1], to[2] !== undefined ? o[2] + to[2] : cur[2]]);
        if (ev.spin) {
          this.yaw.set(f, this.yaw.at(f));
          this.yaw.set(ev.until, this.yaw.at(f) + (ev.spin * Math.PI) / 180);
        }
        break;
      }
      case 'walk': {
        const o = this.origin;
        const p0: V3 = [o[0] + ev.from[0], o[1] + ev.from[1], this.root.last()[2]];
        const p1: V3 = [o[0] + ev.to[0], o[1] + ev.to[1], this.root.last()[2]];
        const yaw = Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1]));
        this.yaw.set(f, yaw);
        this.root.set(f, p0);
        this.root.set(ev.until, p1);
        const step = ev.step ?? 16;
        for (let fr = f, i = 0; fr <= ev.until; fr += step, i++) {
          const ph = i % 2 === 0 ? 1 : -1;
          const last = fr + step > ev.until;
          const amp = last ? 0 : 0.42;
          for (const [side, sg] of [['L', 1], ['R', -1]] as const) {
            this.legs[side].th.set(fr, -amp * ph * sg);
            this.legs[side].kn.set(fr, last ? 0 : ph * sg < 0 ? 0.55 : 0.1);
            this.arm(side, 'rest', fr, 1, [0, 0.13 * ph * sg * (last ? 0 : 1), 0.03]);
          }
          this.hipsZ.set(fr, HIP_Z + (last ? 0 : 0.025));
          const mid = fr + Math.floor(step / 2);
          if (mid < ev.until) this.hipsZ.set(mid, HIP_Z - 0.012);
        }
        this.arm('L', 'rest', ev.until, 4);
        this.arm('R', 'rest', ev.until, 4);
        break;
      }
      case 'turn':
        this.yaw.set(f, this.yaw.last());
        this.yaw.set(f + tr, ((ev.facing ?? 0) * Math.PI) / 180);
        break;
      case 'hop':
        this.hipsZ.set(f, HIP_Z);
        this.hipsZ.set(f + 4, HIP_Z + 0.06);
        this.hipsZ.set(f + 9, HIP_Z);
        break;
      case 'wave': {
        this.arm(ev.side ?? 'R', 'wave', f, 8);
        let k = 0;
        for (let fr = f + 8; fr < ev.until - 6; fr += 6, k++) this.arm(ev.side ?? 'R', 'wave', fr, 6, [k % 2 ? 0.06 : -0.06, 0, 0]);
        this.arm(ev.side ?? 'R', 'rest', ev.until - 6, 10);
        break;
      }
      case 'xray':
        this.xray.set(f, this.xray.last());
        this.xray.set(f + (ev.dur ?? 15), 1);
        break;
      case 'elder':
        this.elder.set(f, this.elder.at(f));
        this.elder.set(f + (ev.dur ?? 8), 1);
        break;
      case 'young':
        this.elder.set(f, this.elder.at(f));
        this.elder.set(f + (ev.dur ?? 8), 0);
        break;
      case 'cpr': {
        // chest compressions: rhythmic forward lean, ~110/min
        const end = ev.until ?? f + 90;
        const base = ev.fwd ?? 0.32;
        for (let fr = f, k = 0; fr < end; fr += 8, k++) this.lean.set(fr, [base + (k % 2 ? 0 : 0.12), 0]);
        this.lean.set(end + 6, [base, 0]);
        break;
      }
      case 'shiver':
        this.shivers.push([f, ev.until ?? f + 20, ev.amp ?? 0.012]);
        break;
      case 'xray_off':
        this.xray.set(f, this.xray.last());
        this.xray.set(f + (ev.dur ?? 10), 0);
        break;
      case 'brain_glow': {
        const ci = this.colors.indexOf(ev.color ?? '#7FC8FF');
        const idx = ci >= 0 ? ci : this.colors.push(ev.color) - 1;
        this.brainColor.set(f, idx);
        this.brainGlow.set(f, this.brainGlow.at(f));
        this.brainGlow.set(f + (ev.dur ?? 10), ev.strength ?? 1);
        if (ev.hold !== undefined) {
          this.brainGlow.set(f + (ev.dur ?? 10) + ev.hold, ev.strength ?? 1);
          this.brainGlow.set(f + (ev.dur ?? 10) + ev.hold + (ev.fade ?? 8), 0);
        }
        break;
      }
      case 'stand':
      case 'sit': {
        // sw06: rise from / sink into the seat; root slides `fwd` m along facing so the feet stay planted
        const up = ev.do === 'stand';
        const dur = ev.dur ?? 18;
        if (!this.sitAmt) this.sitAmt = new Track<number>(this.sitting ? 1 : 0);
        this.sitting = true;
        this.sitAmt.set(f, up ? 1 : 0);
        this.sitAmt.set(f + dur, up ? 0 : 1);
        const yaw = this.yaw.at(f);
        const d = (ev.fwd ?? 0.28) * (up ? 1 : -1);
        const cur = this.root.at(f) as V3;
        this.root.set(f, cur);
        this.root.set(f + dur, [cur[0] + Math.sin(yaw) * d, cur[1] - Math.cos(yaw) * d, cur[2]]);
        this.lean.set(f, this.lean.last());
        this.lean.set(f + Math.round(dur * 0.45), [0.38, 0]);
        this.lean.set(f + dur + 6, [0, 0]);
        break;
      }
      case 'blink':
        this.blink.set(f, 1);
        this.blink.set(f + 2, 0.08);
        this.blink.set(f + 4, 1);
        break;
      case 'reach': {
        const side = ev.side ?? 'R';
        const inv = this.chestWorld(f + tr).invert();
        const local = this.point(ev.target, f + tr).applyMatrix4(inv);
        const sx = side === 'L' ? 1 : -1;
        this.arm(side, { t: [local.x, local.y, local.z], pole: [sx, 0.6, -1], abs: true }, f, tr);
        break;
      }
      default:
        throw new Error(`unknown actor action ${ev.do}`);
    }
  }

  poseAt(fRaw: number): CharPose {
    // cel-toon "on twos": limbs/head/torso hold each pose for TWOS_HOLD frames (30fps -> 15 poses/s);
    // root, yaw and face stay smooth. Pure function of frame, so render order is irrelevant.
    const f = TWOS_HOLD > 1 && !this.cfg.smooth ? Math.floor(fRaw / TWOS_HOLD) * TWOS_HOLD : fRaw;
    const idleOn = !!this.life || this.idle.some(([a, b]) => f >= a && f <= b);
    const breath = idleOn ? (0.5 + 0.5 * Math.sin((f / 60) * Math.PI * 2)) * (this.life?.breath ?? 1) : 0;
    const arm = (s: 'L' | 'R') => ({ t: this.arms[s].t.at(f) as V3, pole: this.arms[s].pole.at(f) as V3, finger: this.arms[s].finger.at(f) });
    const fc = this.face;
    let neck = this.neck.at(f);
    let head = this.head.at(f);
    if (this.life && this.life.head > 0) { // slow organic head drift (layered sines, deterministic)
      const h = this.life.head, s = this.cfg.id.length;
      neck = [neck[0] + h * (Math.sin(f / 41 + s) * 0.6 + Math.sin(f / 17.3 + 2 * s) * 0.25), neck[1] + h * 0.5 * Math.sin(f / 53 + s * 0.7)];
      head = [head[0] + h * 0.4 * Math.sin(f / 37 + s * 1.3), head[1]];
    }
    const pf = this.perfAt(fRaw);
    if (this.perf) { neck = [neck[0] + pf[5], neck[1] + pf[4] * 0.5]; head = [head[0] + pf[6], head[1] + pf[4] * 0.6]; }
    let root = this.root.at(fRaw) as V3;
    for (const [a, b, amp] of this.shivers) {
      if (f >= a && f < b) {
        const r = rng(f * 977 + 3);
        root = [root[0] + (r() * 2 - 1) * amp, root[1], root[2] + (r() * 2 - 1) * amp * 0.5];
      }
    }
    let lean = this.lean.at(f) as [number, number];
    let legs: CharPose['legs'] = { L: [this.legs.L.th.at(f), this.legs.L.kn.at(f)], R: [this.legs.R.th.at(f), this.legs.R.kn.at(f)] };
    let hipsZ = this.hipsZ.at(f);
    if (this.kneeling) {
      hipsZ = hipsZ - HIP_Z + 0.47;
      legs = { L: [legs.L[0] - 0.15, legs.L[1] + 1.55], R: [legs.R[0] - 0.15, legs.R[1] + 1.55] };
    }
    if (this.sitting) {
      const s = this.sitAmt ? this.sitAmt.at(f) : 1;
      hipsZ = hipsZ + (this.seat - HIP_Z) * s;
      legs = { L: [legs.L[0] - 1.45 * s, legs.L[1] + 1.45 * s], R: [legs.R[0] - 1.45 * s, legs.R[1] + 1.45 * s] };
    }
    if (this.floorSit) {
      hipsZ = hipsZ + (this.seat - HIP_Z);
      legs = { L: [legs.L[0] - 1.56, legs.L[1] + 0.08], R: [legs.R[0] - 1.52, legs.R[1] + 0.1] };
    }
    if (this.floating) {
      // zero gravity: hover, bob, gentle tumble, relaxed bent legs
      root = [root[0], root[1], root[2] + 0.42 + 0.05 * Math.sin(f / 22)];
      lean = [lean[0] + 0.06 * Math.sin(f / 37), lean[1] + 0.05 * Math.sin(f / 29)];
      legs = { L: [legs.L[0] + 0.35 + 0.08 * Math.sin(f / 31), legs.L[1] + 0.55], R: [legs.R[0] - 0.12 + 0.08 * Math.sin(f / 27), legs.R[1] + 0.35] };
    }
    return {
      root,
      yaw: this.yaw.at(fRaw),
      lying: this.lying,
      hipsZ,
      sway: idleOn && !this.cfg.smooth ? 0.025 * Math.sin(f / 23) : 0,
      lean,
      breath,
      neck: [neck[0], neck[1]],
      head: [head[0], head[1] + this.talkNod.at(f)],
      arms: { L: arm('L'), R: arm('R') },
      legs,
      ...(this.legsX ? { legsX: { L: [this.legsX.L.ab.at(f), this.legsX.L.li.at(f), this.legsX.L.sp?.at(f) ?? 0], R: [this.legsX.R.ab.at(f), this.legsX.R.li.at(f), this.legsX.R.sp?.at(f) ?? 0] } as CharPose['legsX'] } : {}),
      face: {
        browZ: fc.browZ.at(fRaw) + pf[0], browRot: fc.browRot.at(fRaw) + pf[1], asym: pf[2], cheek: pf[9], gaze: [pf[7], pf[8]], eyes: fc.eyes.at(fRaw) * this.blink.at(fRaw) * pf[3], smile: fc.smile.at(fRaw),
        frown: fc.frown.at(fRaw, true), open: Math.max(fc.open.at(fRaw), this.talk.at(fRaw)), round: fc.round.at(fRaw, true),
        eyeOff: [Math.max(-0.012, Math.min(0.012, neck[0] * 0.02 + pf[7] * 0.011)), Math.max(-0.01, Math.min(0.01, neck[1] * 0.02 + pf[8] * 0.009))],
        lid: fc.lid.at(fRaw), skew: fc.skew.at(fRaw), arc: fc.arc.at(fRaw), vis: this.visAt(fRaw),
      },
      twist: this.twist.at(f),
      xray: this.xray.at(f),
      elder: this.elder.at(f),
      brainGlow: this.brainGlow.at(f),
      brainColor: this.colors[this.brainColor.at(f, true)] ?? '#7FC8FF',
    };
  }

  /** world position of a named anchor at frame f */
  anchor(part: string, f: number): THREE.Vector3 {
    const local = fk(this.poseAt(f));
    const map: Record<string, [string, V3]> = {
      head: ['headC', [0, 0, 0]], brain: ['headC', [0, 0.01, 0.025]], chest: ['chest', [0, 0, 0]], hips: ['hips', [0, 0, 0]],
      root: ['root', [0, 0, 0]], handR: ['handR', [0, 0, 0]], handL: ['handL', [0, 0, 0]], elR: ['elR', [0, 0, 0]], elL: ['elL', [0, 0, 0]],
    };
    const [node, off] = map[part] ?? ['headC', [0, 0, 0]];
    return new THREE.Vector3(...off).applyMatrix4(worldOf(local, node));
  }
}
