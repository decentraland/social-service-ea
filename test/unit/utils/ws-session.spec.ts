import { verify } from '@dcl/crypto-middleware'
import { EXPLORER_COMMS_HANDSHAKE_INTENT, SCENE_SIGNER } from '../../../src/utils/auth-metadata'
import { verifyWsAuthChain, verifyWsIdentity } from '../../../src/utils/ws-session'
import { AuthChainHeaders } from '../../../src/utils/ws-auth'

// Only `verify` is mocked, so the real metadata policy wired by ws-session runs. The mock lets each
// test read the `metadataValidator` ws-session handed to `verify` and exercise it directly, without a
// catalyst round-trip.
jest.mock('@dcl/crypto-middleware', () => ({
  ...jest.requireActual('@dcl/crypto-middleware'),
  verify: jest.fn()
}))

const verifyMock = verify as jest.MockedFunction<typeof verify>

type MetadataValidator = (metadata: Record<string, unknown>) => boolean

function metadataValidatorFromLastCall(): MetadataValidator {
  const options = verifyMock.mock.calls[0][3]
  return options!.metadataValidator as MetadataValidator
}

function encodeFrame(headers: Record<string, unknown>): ArrayBuffer {
  return new TextEncoder().encode(JSON.stringify(headers)).buffer
}

// Only the `fetcher` field is used, and only to be forwarded to the mocked `verify`.
const components = { fetcher: {} } as Parameters<typeof verifyWsAuthChain>[0]

const EXPIRATION = 300000

beforeEach(() => {
  verifyMock.mockReset()
  verifyMock.mockResolvedValue({ auth: '0x1234', authMetadata: {} } as Awaited<ReturnType<typeof verify>>)
})

describe('verifyWsAuthChain', () => {
  const headers = {} as AuthChainHeaders

  describe.each(['/', '/v1/stream'])('when authenticating the %s socket', (path) => {
    let metadataValidator: MetadataValidator

    beforeEach(async () => {
      await verifyWsAuthChain(components, headers, EXPIRATION, path)
      metadataValidator = metadataValidatorFromLastCall()
    })

    it('should verify the chain against the socket own path', () => {
      expect(verifyMock).toHaveBeenCalledWith('get', path, headers, expect.anything())
    })

    it('should refuse an explorer comms-handshake signature, so a replayed realm-connect chain cannot open the socket', () => {
      expect(metadataValidator({ signer: 'dcl:explorer', intent: EXPLORER_COMMS_HANDSHAKE_INTENT })).toBe(false)
    })

    it('should refuse the handshake intent spelled under a re-cased key', () => {
      expect(metadataValidator({ Intent: EXPLORER_COMMS_HANDSHAKE_INTENT })).toBe(false)
    })

    it('should still refuse the scene signer', () => {
      expect(metadataValidator({ signer: SCENE_SIGNER })).toBe(false)
    })

    it('should accept the empty metadata an explorer social client signs', () => {
      expect(metadataValidator({})).toBe(true)
    })
  })
})

describe('verifyWsIdentity', () => {
  describe.each(['/', '/v1/stream'])('when authenticating the %s socket from a first frame', (path) => {
    let metadataValidator: MetadataValidator

    beforeEach(async () => {
      await verifyWsIdentity(components, encodeFrame({}), EXPIRATION, path)
      metadataValidator = metadataValidatorFromLastCall()
    })

    it('should verify the chain against the socket own path', () => {
      expect(verifyMock).toHaveBeenCalledWith('get', path, expect.anything(), expect.anything())
    })

    it('should refuse an explorer comms-handshake signature', () => {
      expect(metadataValidator({ signer: 'dcl:explorer', intent: EXPLORER_COMMS_HANDSHAKE_INTENT })).toBe(false)
    })

    it('should accept the empty metadata an explorer social client signs', () => {
      expect(metadataValidator({})).toBe(true)
    })
  })
})
