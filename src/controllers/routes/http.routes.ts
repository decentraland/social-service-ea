import { referralWritesEnabled } from '../../logic/referral/writes'
import { IHttpServerComponent } from '@dcl/core-commons'
import { Router } from '@dcl/http-server'
import { GlobalContext } from '../../types'
import { bearerTokenMiddleware, errorHandler } from '@dcl/http-commons'
import {
  getCommunityHandler,
  getCommunitiesHandler,
  deleteCommunityHandler,
  getCommunityMembersHandler,
  getMemberCommunitiesHandler,
  removeMemberFromCommunityHandler,
  createCommunityHandler,
  addMemberToCommunityHandler,
  unbanMemberHandler,
  banMemberHandler,
  getBannedMembersHandler,
  createReferralHandler,
  updateReferralSignedUpHandler,
  getInvitedUsersAcceptedHandler,
  updateMemberRoleHandler,
  getCommunityPlacesHandler,
  addCommunityPlacesHandler,
  removeCommunityPlaceHandler,
  updateCommunityHandler,
  updateCommunityPartiallyHandler,
  addReferralEmailHandler,
  getActiveCommunityVoiceChatsHandler,
  startPrivateVoiceChatHandler,
  getIncomingPrivateVoiceChatHandler,
  updatePrivateVoiceChatHandler,
  endPrivateVoiceChatHandler,
  startCommunityVoiceChatHandler,
  endCommunityVoiceChatHandler,
  joinCommunityVoiceChatHandler,
  kickCommunityVoiceChatParticipantHandler,
  promoteCommunityVoiceChatSpeakerHandler,
  demoteCommunityVoiceChatSpeakerHandler,
  muteCommunityVoiceChatSpeakerHandler,
  createCommunityVoiceChatSpeakRequestHandler,
  removeCommunityVoiceChatSpeakRequestHandler,
  getMemberRequestsHandler,
  getCommunityRequestsHandler,
  getManagedCommunitiesHandler,
  createCommunityRequestHandler,
  updateCommunityRequestStatusHandler,
  getCommunityInvitesHandler,
  getAllCommunitiesForModerationHandler,
  createCommunityPostHandler,
  getCommunityPostsHandler,
  deleteCommunityPostHandler,
  likeCommunityPostHandler,
  unlikeCommunityPostHandler,
  getMemberCommunitiesByIdsHandler,
  addUserMuteHandler,
  removeUserMuteHandler,
  getUserMutesHandler,
  getSocialSettingsHandler,
  updateSocialSettingsHandler,
  getPrivateMessagesSettingsHandler,
  getCommunityV2Handler,
  getCommunitiesV2Handler,
  getCommunityMembersV2Handler,
  getBannedMembersV2Handler,
  getCommunityRequestsV2Handler,
  getMemberRequestsV2Handler,
  getCommunityPostsV2Handler,
  getFriendsV2Handler,
  getMutualFriendsV2Handler,
  getFriendshipStatusHandler,
  getFriendshipRequestsV2Handler,
  createFriendshipRequestHandler,
  updateFriendshipRequestHandler,
  removeFriendHandler,
  getBlockedUsersV2Handler,
  getBlockingStatusHandler,
  blockUserHandler,
  unblockUserHandler
} from '../handlers/http'
import { wellKnownComponents } from '@dcl/crypto-middleware'
import { multipartParserWrapper } from '../../utils/multipart'
import { rejectSceneSignerAndCommsHandshake } from '../../utils/auth-metadata'
import { communitiesErrorsHandler } from '../middlewares/communities-errors'
import { voiceChatsErrorsHandler } from '../middlewares/voice-chats-errors'
import { friendsErrorsHandler } from '../middlewares/friends-errors'
import { reportUnhandledErrors } from '../middlewares/report-unhandled-errors'
import {
  UpdateMemberRoleSchema,
  UpdateCommunityPartiallySchema,
  AddCommunityPlacesSchema,
  CreateCommunityPostSchema,
  StartPrivateVoiceChatSchema,
  UpdatePrivateVoiceChatSchema,
  StartCommunityVoiceChatSchema,
  UpdateCommunityVoiceChatSpeakerSchema,
  CreateReferralSchema,
  AddReferralEmailSchema,
  CreateCommunityRequestSchema,
  UpdateCommunityRequestStatusSchema,
  UpdateSocialSettingsSchema,
  GetMemberCommunitiesByIdsSchema,
  CreateFriendshipRequestSchema,
  UpdateFriendshipRequestSchema,
  BlockUserSchema
} from '../handlers/http/schemas'

export async function setupHttpRoutes(context: GlobalContext): Promise<Router<GlobalContext>> {
  const {
    components: { fetcher, config, schemaValidator }
  } = context

  const API_ADMIN_TOKEN = await config.getString('API_ADMIN_TOKEN')
  const router = new Router<GlobalContext>()

  const signedFetchMiddleware = ({ optional = false }: { optional?: boolean } = {}) =>
    wellKnownComponents({
      fetcher,
      optional,
      onError: (err: any) => ({
        error: err.message,
        message: 'This endpoint requires a signed fetch request. See ADR-44.'
      }),
      // Refuses a scene-signed chain, and a re-spelled `signer` rather than folding it: 6.x hands
      // the handler exactly the metadata bytes the client signed, so nothing may be rewritten here.
      // Also refuses the explorer's auto-signed comms-handshake intent, which would otherwise let a
      // replayed realm-connect signature drive these HTTP mutations as the victim.
      metadataValidator: rejectSceneSignerAndCommsHandshake
    })

  router.use(errorHandler)
  // Between the two on purpose: errorHandler turns the error into a 500 without rethrowing, so
  // nothing outside it can see what failed, and the domain error handlers map their own errors to
  // 4xx below, so those never reach the reporter.
  router.use(reportUnhandledErrors)
  router.use(communitiesErrorsHandler)
  router.use(voiceChatsErrorsHandler)
  router.use(friendsErrorsHandler)

  if (API_ADMIN_TOKEN) {
    router.get('/v1/communities/:address/managed', bearerTokenMiddleware(API_ADMIN_TOKEN), getManagedCommunitiesHandler)
  }

  router.get('/v1/communities/:id', signedFetchMiddleware({ optional: true }), getCommunityHandler)
  router.get('/v1/communities', signedFetchMiddleware({ optional: true }), getCommunitiesHandler)
  router.get('/v1/communities/:id/members', signedFetchMiddleware({ optional: true }), getCommunityMembersHandler)

  router.post('/v1/communities/:id/members', signedFetchMiddleware(), addMemberToCommunityHandler)
  router.delete('/v1/communities/:id/members/:memberAddress', signedFetchMiddleware(), removeMemberFromCommunityHandler)
  router.patch(
    '/v1/communities/:id/members/:address',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdateMemberRoleSchema),
    updateMemberRoleHandler
  )

  router.get('/v1/communities/:id/bans', signedFetchMiddleware(), getBannedMembersHandler)
  router.post('/v1/communities/:id/members/:memberAddress/bans', signedFetchMiddleware(), banMemberHandler)
  router.delete('/v1/communities/:id/members/:memberAddress/bans', signedFetchMiddleware(), unbanMemberHandler)

  router.get('/v1/members/:address/communities', signedFetchMiddleware({ optional: true }), getMemberCommunitiesHandler)

  if (API_ADMIN_TOKEN) {
    router.post(
      '/v1/members/:address/communities',
      bearerTokenMiddleware(API_ADMIN_TOKEN),
      schemaValidator.withSchemaValidatorMiddleware(GetMemberCommunitiesByIdsSchema),
      getMemberCommunitiesByIdsHandler
    )
  }
  router.get('/v1/members/:address/requests', signedFetchMiddleware(), getMemberRequestsHandler)
  router.get('/v1/communities/:id/requests', signedFetchMiddleware(), getCommunityRequestsHandler)

  router.get('/v1/members/:address/invites', signedFetchMiddleware(), getCommunityInvitesHandler)

  // The multipart wrapper enriches the context with the parsed form data but is otherwise
  // path/verification-agnostic, so cast to the route handler type expected by the router.
  router.post(
    '/v1/communities',
    signedFetchMiddleware(),
    multipartParserWrapper(createCommunityHandler) as unknown as IHttpServerComponent.IRequestHandler<GlobalContext>
  )
  router.put(
    '/v1/communities/:id',
    signedFetchMiddleware(),
    multipartParserWrapper(updateCommunityHandler) as unknown as IHttpServerComponent.IRequestHandler<GlobalContext>
  )
  router.patch(
    '/v1/communities/:id',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdateCommunityPartiallySchema),
    updateCommunityPartiallyHandler
  )
  router.delete('/v1/communities/:id', signedFetchMiddleware(), deleteCommunityHandler)

  router.get('/v1/communities/:id/places', signedFetchMiddleware({ optional: true }), getCommunityPlacesHandler)
  router.post(
    '/v1/communities/:id/places',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(AddCommunityPlacesSchema),
    addCommunityPlacesHandler
  )
  router.delete('/v1/communities/:id/places/:placeId', signedFetchMiddleware(), removeCommunityPlaceHandler)

  // Community Posts
  router.get('/v1/communities/:id/posts', signedFetchMiddleware({ optional: true }), getCommunityPostsHandler)
  router.post(
    '/v1/communities/:id/posts',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(CreateCommunityPostSchema),
    createCommunityPostHandler
  )
  router.delete('/v1/communities/:id/posts/:postId', signedFetchMiddleware(), deleteCommunityPostHandler)
  router.post('/v1/communities/:id/posts/:postId/like', signedFetchMiddleware(), likeCommunityPostHandler)
  router.delete('/v1/communities/:id/posts/:postId/like', signedFetchMiddleware(), unlikeCommunityPostHandler)

  // GET updates the viewed count, so it must follow the write freeze too.
  if (await referralWritesEnabled(config)) {
    router.post(
      '/v1/referral-progress',
      signedFetchMiddleware(),
      schemaValidator.withSchemaValidatorMiddleware(CreateReferralSchema),
      createReferralHandler
    )
    router.patch('/v1/referral-progress', signedFetchMiddleware(), updateReferralSignedUpHandler)
    router.get('/v1/referral-progress', signedFetchMiddleware(), getInvitedUsersAcceptedHandler)
    router.post(
      '/v1/referral-email',
      signedFetchMiddleware(),
      schemaValidator.withSchemaValidatorMiddleware(AddReferralEmailSchema),
      addReferralEmailHandler
    )
  } else {
    const unavailable = async () => ({ status: 503, body: { error: 'Referral writes are disabled' } })
    router.post('/v1/referral-progress', signedFetchMiddleware(), unavailable)
    router.patch('/v1/referral-progress', signedFetchMiddleware(), unavailable)
    router.get('/v1/referral-progress', signedFetchMiddleware(), unavailable)
    router.post('/v1/referral-email', signedFetchMiddleware(), unavailable)
  }

  router.post(
    '/v1/communities/:id/requests',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(CreateCommunityRequestSchema),
    createCommunityRequestHandler
  )
  router.patch(
    '/v1/communities/:id/requests/:requestId',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdateCommunityRequestStatusSchema),
    updateCommunityRequestStatusHandler
  )

  // Social settings
  router.get('/v1/social-settings', signedFetchMiddleware(), getSocialSettingsHandler)
  router.patch(
    '/v1/social-settings',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdateSocialSettingsSchema),
    updateSocialSettingsHandler
  )
  router.get('/v1/private-messages-settings', signedFetchMiddleware(), getPrivateMessagesSettingsHandler)

  // User mute routes
  router.get('/v1/mutes', signedFetchMiddleware(), getUserMutesHandler)
  router.post('/v1/mutes', signedFetchMiddleware(), addUserMuteHandler)
  router.delete('/v1/mutes', signedFetchMiddleware(), removeUserMuteHandler)

  // Friends. The reads are in the v2 section below.
  router.delete('/v1/friends/:address', signedFetchMiddleware(), removeFriendHandler)
  router.get('/v1/users/:address/friendship-status', signedFetchMiddleware(), getFriendshipStatusHandler)
  router.post(
    '/v1/friendship-requests',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(CreateFriendshipRequestSchema),
    createFriendshipRequestHandler
  )
  router.patch(
    '/v1/friendship-requests/:address',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdateFriendshipRequestSchema),
    updateFriendshipRequestHandler
  )

  // Blocks. The read is in the v2 section below.
  router.post(
    '/v1/blocks',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(BlockUserSchema),
    blockUserHandler
  )
  router.delete('/v1/blocks/:address', signedFetchMiddleware(), unblockUserHandler)
  router.get('/v1/blocking-status', signedFetchMiddleware(), getBlockingStatusHandler)

  // Community voice chats
  router.get('/v1/community-voice-chats/active', signedFetchMiddleware(), getActiveCommunityVoiceChatsHandler)

  // Private voice chats
  router.post(
    '/v1/private-voice-chats',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(StartPrivateVoiceChatSchema),
    startPrivateVoiceChatHandler
  )
  router.get('/v1/private-voice-chats/incoming', signedFetchMiddleware(), getIncomingPrivateVoiceChatHandler)
  router.patch(
    '/v1/private-voice-chats/:callId',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdatePrivateVoiceChatSchema),
    updatePrivateVoiceChatHandler
  )
  router.delete('/v1/private-voice-chats/:callId', signedFetchMiddleware(), endPrivateVoiceChatHandler)

  // Community voice chats
  router.post(
    '/v1/community-voice-chats',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(StartCommunityVoiceChatSchema),
    startCommunityVoiceChatHandler
  )
  router.delete('/v1/community-voice-chats/:communityId', signedFetchMiddleware(), endCommunityVoiceChatHandler)
  router.post(
    '/v1/community-voice-chats/:communityId/participants',
    signedFetchMiddleware(),
    joinCommunityVoiceChatHandler
  )
  router.delete(
    '/v1/community-voice-chats/:communityId/participants/:address',
    signedFetchMiddleware(),
    kickCommunityVoiceChatParticipantHandler
  )
  router.put(
    '/v1/community-voice-chats/:communityId/speakers/:address',
    signedFetchMiddleware(),
    promoteCommunityVoiceChatSpeakerHandler
  )
  router.patch(
    '/v1/community-voice-chats/:communityId/speakers/:address',
    signedFetchMiddleware(),
    schemaValidator.withSchemaValidatorMiddleware(UpdateCommunityVoiceChatSpeakerSchema),
    muteCommunityVoiceChatSpeakerHandler
  )
  router.delete(
    '/v1/community-voice-chats/:communityId/speakers/:address',
    signedFetchMiddleware(),
    demoteCommunityVoiceChatSpeakerHandler
  )
  router.post(
    '/v1/community-voice-chats/:communityId/speak-requests',
    signedFetchMiddleware(),
    createCommunityVoiceChatSpeakRequestHandler
  )
  router.delete(
    '/v1/community-voice-chats/:communityId/speak-requests/:address',
    signedFetchMiddleware(),
    removeCommunityVoiceChatSpeakRequestHandler
  )

  // Moderation endpoints
  router.get('/v1/moderation/communities', signedFetchMiddleware(), getAllCommunitiesForModerationHandler)

  // v2 endpoints: same behavior as their v1 counterparts but the responses contain only
  // addresses (no Catalyst profile information). Same middleware as the v1 routes. The friends
  // and blocks reads have no v1 route: their profile-returning versions only exist on RPC.
  router.get('/v2/communities/:id', signedFetchMiddleware({ optional: true }), getCommunityV2Handler)
  router.get('/v2/communities', signedFetchMiddleware({ optional: true }), getCommunitiesV2Handler)
  router.get('/v2/communities/:id/members', signedFetchMiddleware({ optional: true }), getCommunityMembersV2Handler)
  router.get('/v2/communities/:id/bans', signedFetchMiddleware(), getBannedMembersV2Handler)
  router.get('/v2/members/:address/requests', signedFetchMiddleware(), getMemberRequestsV2Handler)
  router.get('/v2/communities/:id/requests', signedFetchMiddleware(), getCommunityRequestsV2Handler)
  router.get('/v2/communities/:id/posts', signedFetchMiddleware({ optional: true }), getCommunityPostsV2Handler)
  router.get('/v2/friends', signedFetchMiddleware(), getFriendsV2Handler)
  router.get('/v2/users/:address/mutual-friends', signedFetchMiddleware(), getMutualFriendsV2Handler)
  router.get('/v2/friendship-requests', signedFetchMiddleware(), getFriendshipRequestsV2Handler)
  router.get('/v2/blocks', signedFetchMiddleware(), getBlockedUsersV2Handler)

  return router
}
