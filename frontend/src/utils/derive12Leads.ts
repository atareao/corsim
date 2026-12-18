/**
 * Derive 12-lead ECG from a single-lead ECG signal.
 *
 * Formulas (gain k = 1.0, augmentation factor φ₂ = 1.5):
 *
 *   Standard limb leads (Einthoven's triangle):
 *     I  = k · x                (lead I: RA − LA)
 *     II = k · φ₂ · x           (lead II: RA − LL)
 *     III = II − I              (lead III: LA − LL; Einthoven's law)
 *
 *   Augmented unipolar limb leads:
 *     aVR = −I                  (aVR: augmented voltage from right arm)
 *     aVL = I − II / 2          (aVL: augmented voltage from left arm)
 *     aVF = II − I / 2          (aVF: augmented voltage from left leg)
 *
 *   Precordial leads V1–V6 (increasing gain and offset):
 *     Vn = gₙ · x + oₙ          where gₙ increases and oₙ increases with n
 *     V1 = 0.5 · x + 0.0
 *     V2 = 0.7 · x + 0.1
 *     V3 = 0.9 · x + 0.2
 *     V4 = 1.1 · x + 0.3
 *     V5 = 1.3 · x + 0.4
 *     V6 = 1.5 · x + 0.5
 *
 * All derivations are deterministic, stateless, and produce series of length
 * equal to the input. An empty input yields 12 empty arrays.
 */
export function derive12Leads(ecg: number[], sampleRateHz: number): Record<string, number[]> {
  void sampleRateHz; // reserved for future windowing/normalization
  const n = ecg.length;

  // Empty input → 12 empty arrays, no error
  if (n === 0) {
    return {
      I: [],
      II: [],
      III: [],
      aVR: [],
      aVL: [],
      aVF: [],
      V1: [],
      V2: [],
      V3: [],
      V4: [],
      V5: [],
      V6: [],
    };
  }

  const k = 1.0;
  const phi2 = 1.5; // augmentation factor for Lead II

  // Standard limb leads
  const I: number[] = ecg.map(v => k * v);
  const II: number[] = ecg.map(v => k * phi2 * v);
  const III: number[] = II.map((val, i) => val - I[i]);

  // Augmented unipolar limb leads
  const aVR: number[] = I.map(v => -v);          // aVR = −I
  const aVL: number[] = I.map((val, i) => val - II[i] / 2); // aVL = I − II/2
  const aVF: number[] = II.map((val, i) => val - I[i] / 2); // aVF = II − I/2

  // Precordial leads V1–V6 (increasing gain and offset)
  const V1: number[] = ecg.map(v => 0.5 * v + 0.0);
  const V2: number[] = ecg.map(v => 0.7 * v + 0.1);
  const V3: number[] = ecg.map(v => 0.9 * v + 0.2);
  const V4: number[] = ecg.map(v => 1.1 * v + 0.3);
  const V5: number[] = ecg.map(v => 1.3 * v + 0.4);
  const V6: number[] = ecg.map(v => 1.5 * v + 0.5);

  return {
    I,
    II,
    III,
    aVR,
    aVL,
    aVF,
    V1,
    V2,
    V3,
    V4,
    V5,
    V6,
  };
}