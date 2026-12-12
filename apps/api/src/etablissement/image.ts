// Format et dimensions d'une image PNG ou JPEG, lus dans ses premiers octets (É-21 critère 3 : logo de
// 300 × 300 pixels au moins), sans bibliothèque de traitement d'image. Le contenu est reconnu par sa signature,
// jamais par l'extension du fichier ni par le type annoncé par le navigateur.

export interface DimensionsImage {
  format: 'png' | 'jpg';
  largeur: number;
  hauteur: number;
}

const SIGNATURE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// Marqueurs JPEG de début de trame (SOF0 à SOF15), sauf DHT (C4), JPG (C8) et DAC (CC), qui n'en sont pas.
const NON_SOF = new Set([0xc4, 0xc8, 0xcc]);

export function lireDimensions(b: Buffer): DimensionsImage | null {
  // PNG : signature, puis le bloc IHDR (largeur et hauteur sur 4 octets, gros-boutiste).
  if (b.length >= 24 && b.subarray(0, 8).equals(SIGNATURE_PNG) && b.toString('ascii', 12, 16) === 'IHDR') {
    return { format: 'png', largeur: b.readUInt32BE(16), hauteur: b.readUInt32BE(20) };
  }
  // JPEG : SOI (FFD8), puis les segments jusqu'au marqueur de début de trame qui porte hauteur et largeur.
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 <= b.length) {
    if (b[i] !== 0xff) return null; // structure invalide
    const marqueur = b[i + 1]!;
    if (marqueur === 0xff) {
      i += 1; // octet de bourrage
      continue;
    }
    if (marqueur === 0x01 || (marqueur >= 0xd0 && marqueur <= 0xd7)) {
      i += 2; // marqueurs sans longueur
      continue;
    }
    if (marqueur === 0xd9 || marqueur === 0xda) return null; // fin d'image ou données avant toute trame
    if (marqueur >= 0xc0 && marqueur <= 0xcf && !NON_SOF.has(marqueur)) {
      return { format: 'jpg', hauteur: b.readUInt16BE(i + 5), largeur: b.readUInt16BE(i + 7) };
    }
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
