import { jpeg, png } from '../../test/http/images-test.js';
import { lireDimensions } from './image.js';

describe('dimensions des logos (É-21 critère 3)', () => {
  it('lit les dimensions d’un PNG', () => {
    expect(lireDimensions(png(150, 120))).toEqual({ format: 'png', largeur: 150, hauteur: 120 });
  });

  it('lit les dimensions d’un JPEG, après un segment APP0 et un octet de bourrage (SOF0 et SOF2)', () => {
    expect(lireDimensions(jpeg(640, 480))).toEqual({ format: 'jpg', largeur: 640, hauteur: 480 });
    expect(lireDimensions(jpeg(300, 301, 0xc2))).toEqual({ format: 'jpg', largeur: 300, hauteur: 301 });
  });

  it('ignore les marqueurs sans longueur et les tables (DHT) avant la trame', () => {
    const dht = Buffer.from([0xff, 0xc4, 0x00, 0x04, 0x00, 0x00]);
    const rst = Buffer.from([0xff, 0xd0]);
    const sof = jpeg(400, 400).subarray(22);
    const b = Buffer.concat([Buffer.from([0xff, 0xd8]), rst, dht, sof]);
    expect(lireDimensions(b)).toEqual({ format: 'jpg', largeur: 400, hauteur: 400 });
  });

  it('refuse ce qui n’est ni PNG ni JPEG, ou un JPEG sans trame', () => {
    expect(lireDimensions(Buffer.from('GIF89a, pas un logo accepté'))).toBeNull();
    expect(lireDimensions(Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 4, 0, 0, 0, 0, 0]))).toBeNull();
    expect(lireDimensions(Buffer.from([0xff, 0xd8, 0x00, 0x11, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(lireDimensions(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
  });
});
