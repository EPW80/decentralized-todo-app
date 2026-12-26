const { isIpfsCid, extractCid, pinDescription, resolveDescription } = require('../../src/services/ipfsService');

// Mock global fetch for gateway calls
const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = jest.fn();
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe('ipfsService', () => {
  describe('isIpfsCid', () => {
    it('should return true for ipfs:// prefixed strings', () => {
      expect(isIpfsCid('ipfs://QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco')).toBe(true);
      expect(isIpfsCid('ipfs://bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi')).toBe(true);
    });

    it('should return false for plain text descriptions', () => {
      expect(isIpfsCid('Buy groceries')).toBe(false);
      expect(isIpfsCid('')).toBe(false);
      expect(isIpfsCid('IPFS://uppercase')).toBe(false);
    });
  });

  describe('extractCid', () => {
    it('should strip the ipfs:// prefix', () => {
      expect(extractCid('ipfs://QmAbc123')).toBe('QmAbc123');
    });

    it('should return the string unchanged if no prefix', () => {
      expect(extractCid('QmAbc123')).toBe('QmAbc123');
    });
  });

  describe('resolveDescription', () => {
    it('should return plain text unchanged with cid: null', async () => {
      const result = await resolveDescription('Buy groceries');
      expect(result).toEqual({ text: 'Buy groceries', cid: null });
    });

    it('should resolve an IPFS CID to its description text', async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ description: 'Buy groceries', version: 1, timestamp: 123 }),
      });

      const result = await resolveDescription('ipfs://QmTestCid123');
      expect(result).toEqual({ text: 'Buy groceries', cid: 'QmTestCid123' });
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('should fallback to second gateway on primary failure', async () => {
      global.fetch = jest.fn()
        .mockRejectedValueOnce(new Error('Gateway timeout'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ description: 'Fallback result', version: 1 }),
        });

      const result = await resolveDescription('ipfs://QmFallbackTest');
      expect(result).toEqual({ text: 'Fallback result', cid: 'QmFallbackTest' });
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should return raw URI when all gateways fail', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('Network error'));

      const result = await resolveDescription('ipfs://QmFailedCid');
      expect(result).toEqual({ text: 'ipfs://QmFailedCid', cid: 'QmFailedCid' });
    });

    it('should handle unexpected JSON format', async () => {
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: 'no description field' }),
      });

      const result = await resolveDescription('ipfs://QmWeirdFormat');
      expect(result.cid).toBe('QmWeirdFormat');
      expect(result.text).toBe('ipfs://QmWeirdFormat');
    });

    it('skips invalid descriptions and retries the dedicated, public and dweb gateways in order', async () => {
      const original = process.env.PINATA_GATEWAY_URL;
      process.env.PINATA_GATEWAY_URL = 'https://dedicated.example/ipfs/';
      try {
        global.fetch = jest.fn()
          .mockResolvedValueOnce({ok: true, json: async () => ({description: 'a'.repeat(501)})})
          .mockResolvedValueOnce({ok: true, json: async () => ({description: ' '})})
          .mockRejectedValueOnce(new Error('unavailable'))
          .mockResolvedValueOnce({ok: true, json: async () => ({description: 'Recovered'})});
        await expect(resolveDescription('ipfs://QmExample')).resolves.toEqual({
          cid: 'QmExample', text: 'Recovered',
        });
        expect(global.fetch.mock.calls[0][0]).toBe('https://dedicated.example/ipfs/QmExample');
        expect(global.fetch.mock.calls[3][0]).toBe('https://dweb.link/ipfs/QmExample');
      } finally {
        if (original === undefined) delete process.env.PINATA_GATEWAY_URL;
        else process.env.PINATA_GATEWAY_URL = original;
      }
    });
  });

  describe('pinDescription', () => {
    const originalPinataJwt = process.env.PINATA_JWT;

    afterEach(() => {
      if (originalPinataJwt === undefined) {
        delete process.env.PINATA_JWT;
      } else {
        process.env.PINATA_JWT = originalPinataJwt;
      }
    });

    it('should throw 503 error when PINATA_JWT is missing', async () => {
      delete process.env.PINATA_JWT;

      await expect(pinDescription('Buy milk')).rejects.toThrow('PINATA_JWT is missing');
    });

    it('rejects a second environment setting before constructing headers', async () => {
      process.env.PINATA_JWT = 'private-token\nIPFS_GATEWAY=https://example.org';
      await expect(pinDescription('Buy milk')).rejects.toMatchObject({
        statusCode: 503, message: 'IPFS upload credentials are misconfigured',
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('keeps sensitive header details out of upload errors', async () => {
      process.env.PINATA_JWT = 'private-token';
      global.fetch.mockRejectedValue(new TypeError('Headers.append: Bearer private-token'));
      await expect(pinDescription('Buy milk')).rejects.toMatchObject({
        statusCode: 502, message: 'IPFS upload failed. Please try again.',
      });
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });

    it('should pin description to Pinata and return ipfs:// URI', async () => {
      process.env.PINATA_JWT = 'test-pinata-jwt';
      global.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ IpfsHash: 'QmPinnedHash123' }),
      });

      const uri = await pinDescription('Buy milk');
      expect(uri).toBe('ipfs://QmPinnedHash123');
      expect(global.fetch).toHaveBeenCalledWith(
        'https://api.pinata.cloud/pinning/pinJSONToIPFS',
        expect.objectContaining({ method: 'POST' }),
      );
    });
  });
});
