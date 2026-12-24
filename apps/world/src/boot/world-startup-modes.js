// Existing startup selectors, without any account, server or storage authority.
export function resolveNpcStartupModes(hostname, startupParams, previewHost) {
    const npcTestMode = ['localhost', '127.0.0.1'].includes(hostname) &&
        startupParams.get('npcTest') === 'a-r1';
    const npcAiPilotMode = npcTestMode && startupParams.get('npcAiPilot') === '1';
    const npcSharedAuthorityPreviewMode = npcTestMode && startupParams.get('npcAuthority') === 'p0' && startupParams.get('npcSync') === 'ng2';
    // Normal deployments start campus NPCs without a domain allowlist. Local and Vercel
    // preview hosts retain explicit selectors; API flags still own AI/quest access.
    const npcProductionMode = !previewHost;
    const npcRecastRuntimeShadowMode = npcProductionMode && startupParams.get('recastShadow') === '1';
    const npcPreviewMode = hostname.endsWith('.vercel.app') &&
        startupParams.get('npcTest') === 'a-r1';
    const npcSharedScheduleMode = npcProductionMode || (previewHost && startupParams.get('npcSync') === 'ng2');
    const npcRosterPreviewMode = previewHost && startupParams.get('campusLife') === 'roster';
    const npcSocialPreviewLevel = previewHost ? startupParams.get('npcSocial') : null;
    const npcObservedConversationPreview = previewHost && startupParams.get('npcConversation') === 'p0';
    const npcObservedConversationMode = npcProductionMode || npcObservedConversationPreview;
    const npcSocialBehaviorPreviewMode = npcSocialPreviewLevel === 'ng15';
    const npcSocialPreviewMode = npcSocialPreviewLevel === 'ng1' || npcSocialBehaviorPreviewMode;
    const npcSocialProductionMode = npcProductionMode;
    const npcSocialMode = npcSocialProductionMode || npcSocialPreviewMode || npcObservedConversationMode;
    const npcEnabled = npcSharedScheduleMode || npcTestMode || npcProductionMode || npcPreviewMode || npcRosterPreviewMode || npcSocialMode;
    return {
        npcTestMode, npcAiPilotMode, npcSharedAuthorityPreviewMode, npcProductionMode,
        npcRecastRuntimeShadowMode, npcPreviewMode, npcSharedScheduleMode, npcRosterPreviewMode,
        npcSocialPreviewLevel, npcObservedConversationPreview, npcObservedConversationMode,
        npcSocialBehaviorPreviewMode, npcSocialPreviewMode, npcSocialProductionMode, npcSocialMode, npcEnabled
    };
}
