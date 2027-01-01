const { decryptText, encryptText, isEncrypted, requireEncryptionKey } = require('../../../src/utils/fieldEncryption');

const otherKey = Buffer.alloc(32, 9).toString('base64');

afterEach(() => jest.restoreAllMocks());

describe('encryptText and decryptText', () => {
  test.each(['Tuzla, Istanbul', 'Üniversite Cad. No:27, Şişli/İSTANBUL', 'a'.repeat(500), '東京 🏠'])(
    'gives back the same text: %s',
    (text) => {
      const stored = encryptText(text);

      expect(isEncrypted(stored)).toBe(true);
      expect(stored).not.toContain(text);
      expect(decryptText(stored)).toBe(text);
    }
  );

  test('the same address never looks the same twice', () => {
    expect(encryptText('Tuzla')).not.toBe(encryptText('Tuzla'));
  });

  test.each(['Tuzla, Istanbul', '', undefined, null])('leaves a value that is not encrypted unchanged: %p', (value) => {
    expect(decryptText(value)).toBe(value);
  });

  test('fails with another key', () => {
    const stored = encryptText('Tuzla');
    jest.replaceProperty(process, 'env', { ...process.env, DATA_ENCRYPTION_KEY: otherKey });

    expect(() => decryptText(stored)).toThrow('Could not decrypt');
  });

  test('fails when the stored value was changed', () => {
    const bytes = Buffer.from(encryptText('Tuzla').slice('enc:v1:'.length), 'base64');
    bytes[bytes.length - 1] ^= 1;

    expect(() => decryptText(`enc:v1:${bytes.toString('base64')}`)).toThrow('Could not decrypt');
  });

  test.each(['enc:v1:', 'enc:v1:abc'])('fails for a cut value: %s', (value) => {
    expect(() => decryptText(value)).toThrow('Could not decrypt');
  });
});

describe('requireEncryptionKey', () => {
  test('accepts 32 bytes in base64', () => {
    expect(requireEncryptionKey({ DATA_ENCRYPTION_KEY: otherKey })).toHaveLength(32);
  });

  test.each([undefined, '', '   '])('says that the key is missing: %p', (value) => {
    expect(() => requireEncryptionKey({ DATA_ENCRYPTION_KEY: value })).toThrow('is not set');
  });

  test.each([
    ['too short', Buffer.alloc(16, 1).toString('base64')],
    ['without the = at the end', otherKey.replace('=', '')],
    ['not base64', 'my secret key!'],
  ])('rejects a key that is %s, without showing it', (_name, value) => {
    expect(() => requireEncryptionKey({ DATA_ENCRYPTION_KEY: value })).toThrow('must be 32 bytes in base64');
    expect(() => requireEncryptionKey({ DATA_ENCRYPTION_KEY: value })).not.toThrow(value);
  });
});
