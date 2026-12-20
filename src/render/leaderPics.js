// Gemalte Herrscherbilder (16:9) je Volk und Stimmung: -1 feindlich, 0 neutral, 1 freundlich.
// Völker ohne Bilder fallen auf die gezeichneten Pixelporträts zurück (leader.js).
import sumerH from '../assets/leaders/sumer_hostile.webp';
import sumerN from '../assets/leaders/sumer_neutral.webp';
import sumerF from '../assets/leaders/sumer_friendly.webp';
import egyptH from '../assets/leaders/egypt_hostile.webp';
import egyptN from '../assets/leaders/egypt_neutral.webp';
import egyptF from '../assets/leaders/egypt_friendly.webp';
import akkadH from '../assets/leaders/akkad_hostile.webp';
import akkadN from '../assets/leaders/akkad_neutral.webp';
import akkadF from '../assets/leaders/akkad_friendly.webp';
import indusH from '../assets/leaders/indus_hostile.webp';
import indusN from '../assets/leaders/indus_neutral.webp';
import indusF from '../assets/leaders/indus_friendly.webp';
import minoanH from '../assets/leaders/minoan_hostile.webp';
import minoanN from '../assets/leaders/minoan_neutral.webp';
import minoanF from '../assets/leaders/minoan_friendly.webp';
import shangH from '../assets/leaders/shang_hostile.webp';
import shangN from '../assets/leaders/shang_neutral.webp';
import shangF from '../assets/leaders/shang_friendly.webp';
import olmecH from '../assets/leaders/olmec_hostile.webp';
import olmecN from '../assets/leaders/olmec_neutral.webp';
import olmecF from '../assets/leaders/olmec_friendly.webp';
import hittiteH from '../assets/leaders/hittite_hostile.webp';
import hittiteN from '../assets/leaders/hittite_neutral.webp';
import hittiteF from '../assets/leaders/hittite_friendly.webp';
import caralH from '../assets/leaders/caral_hostile.webp';
import caralN from '../assets/leaders/caral_neutral.webp';
import caralF from '../assets/leaders/caral_friendly.webp';

export const LPIC = {
  caral: { '-1': caralH, 0: caralN, 1: caralF },
  hittite: { '-1': hittiteH, 0: hittiteN, 1: hittiteF },
  olmec: { '-1': olmecH, 0: olmecN, 1: olmecF },
  shang: { '-1': shangH, 0: shangN, 1: shangF },
  minoan: { '-1': minoanH, 0: minoanN, 1: minoanF },
  indus: { '-1': indusH, 0: indusN, 1: indusF },
  akkad: { '-1': akkadH, 0: akkadN, 1: akkadF },
  sumer: { '-1': sumerH, 0: sumerN, 1: sumerF },
  egypt: { '-1': egyptH, 0: egyptN, 1: egyptF },
};

export function leaderPic(people, mood) {
  const s = LPIC[people];
  return s ? s[mood] || s[0] : null;
}
