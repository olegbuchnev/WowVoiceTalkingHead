# Talk to idle transition investigation (2026-12-17)

User report: after a recording ends, the portrait snaps to idle while the head
is fading. Continuing to talk throughout the fade is not the desired result.
The user selected investigation of a smooth transition before trying a frozen
pose or fading before the audio ends.

Before the trial, `WV:FinishTalkingHead` in `src/Portrait.lua` cleared the talk-loop
flags, called `SetAnimation(0)` immediately, then started the visual fade (normally one second).
Loading and camera setup call `SetDoBlend(false)` to prevent inherited model
transitions during reuse and scale preview. This is a plausible contributor,
not confirmed evidence that this flag controls skeletal animation blending.

The documented PlayerModel methods include `SetDoBlend(bool)` and
`SetAnimation(anim, variation)`, but do not expose an animation transition
duration or bone interpolation controls. Sources reviewed:

- [Generated Blizzard API documentation](https://github.com/Gethe/wow-ui-source/blob/live/Interface/AddOns/Blizzard_APIDocumentationGenerated/FrameAPICharacterModelBaseDocumentation.lua)
- [Forever API mirror](https://wowaddons.gg/forever-api/FrameAPICharacterModelBase)

Minimal client experiment, while the head is playing a recording:

```lua
/run TalkingHeadRu.Model:SetDoBlend(true)
```

Compare the end of the same recording with normal playback. Starting a new
portrait resets this flag through normal camera/model setup. No saved variable
or external addon is changed. The user tested this: the transition improved,
but the jerk remained. Lua mocks only store the flag and cannot prove that
the rendered transition is smooth.

## Retail source and implemented trial

Inspected the current [Retail Lua source](https://github.com/Gethe/wow-ui-source/blob/live/Interface/AddOns/Blizzard_FrameXML/TalkingHeadUI.lua)
and [XML animations](https://github.com/Gethe/wow-ui-source/blob/live/Interface/AddOns/Blizzard_FrameXML/TalkingHeadUI.xml).
`SetupAnimations` obtains line-specific animation kits or intro/loop IDs from
`C_TalkingHead`. For ordinary loops and lines longer than 1.5 seconds, it stops
requesting new loops 1.5 seconds before the line ends. `VOComplete` also disables
looping. Despite its name, `IdleAnim` does not select Stand (animation 0): it
stops the kit or removes the loop callback. Closing fades the model and UI for
one second. Kit-driven content is a separate path and is not reproduced here.

The user explicitly wants fading to begin only after audio completion; early
visual fading is not selected. The initial local trial followed Retail's ordinary-loop
policy using our measured duration and playback clock, and removed the forced
Stand request in `FinishTalkingHead`. Initial load recovery remains available;
settled gestures cannot be revived by late callbacks. New playback resets the
settled state. Preview loops and short/unknown-duration lines retain their
normal looping until completion. No extra timers or animation kits are added.

Native blending stays disabled during model/camera setup. The trial does not
claim to implement arbitrary skeletal crossfading or guarantee the final pose
for every NPC model. The user confirmed in the Forever client that the jerk
disappeared, the result was significantly better and looked acceptable. This
confirms the tested playback, not every NPC model.

The initial complete addon test suite passed. Added a regression for normal loop
restart, final 1.5-second settling, unchanged opacity before sound completion,
late load recovery, no Stand request at completion, and new-playback recovery.
Existing dismissal, preview, queue and scale tests pass. The trial is installed
in Forever, and the installed `Portrait.lua` matches source bytes. User was
asked to `/reload` and compare the same recording without the blend macro.

## Correction after longer playback testing (2026-12-17)

The user subsequently observed that the portrait froze while the recording was
still playing. Release preparation was paused before packaging or publication.
The early 1.5-second settling policy was removed: completed gestures now keep
looping throughout playback, including the final seconds. Audio completion is
the common boundary for cancelling further gesture restarts and starting the
one-second window fade. The current gesture may finish during that fade; there
is still no forced Stand request or promise of a timed skeletal transition.

Regression coverage now checks restarts with 1.6, 1.4 and 0.05 seconds remaining,
fully opaque playback, active late-load recovery before completion, cancellation
of a pending restart at completion, no new animation requests during fading,
and reset for the next recording. Head-transition and portrait tests passed.
The user tested this revision and reported that talking continued throughout
the fade. Cancelling Lua loop restarts does not ensure the remaining native
gesture reaches idle within the one-second fade.

## Explicit idle with native blending (current trial)

The next local trial keeps gesture looping until audio completion, then calls
`SetDoBlend(true)` immediately before `SetAnimation(0)` and starts the existing
fade. This makes the idle request coincide with fade start instead of relying
on the remaining gesture duration. Repeated finish/forced-fade calls do not
restart idle. Late loads cannot revive talking; new playback and preview/model
setup reset blending to false, as before.

The earlier manual blend experiment improved but did not eliminate the jerk.
Enabling it at the exact transition does not establish a guaranteed one-second
skeletal blend. No pre-end settling, audio timing change, extra hold or longer
fade is introduced. Head-transition, portrait and player-preview tests passed,
and the installed Portrait.lua matches the source. The user tested this revision
and called it the best variant so far. After the CatQuest comparison, the user
authorized resuming release 1.4.11-forever with this implementation.

## CatQuest 2.0.8 comparison

Read the installed `CatQuest/Head.lua`, `Portrait.lua`, `Core.lua` and `Mark.lua`
through the configured Forever AddOns path. No external files were modified.
This is a source review, not an independent visual test of CatQuest.

For enabled 3D portraits, the normal end-of-playback path is:

1. `Core.lua:Finished` sets `selfEnded`, calls `SetPlaying(false)` and updates UI.
2. With no playing/pending/paused item or queued successor, `Head.lua:UpdateHead`
   calls `portrait3D:Update(nil, false, db.head3D)`.
3. `Portrait.lua:Update` calls `SetTalking(false)`, which directly requests
   animation 0. `OnAnimFinished` continues selecting idle while `wantTalk=false`.
   There is no custom Talk-to-Idle interpolation in this path.
4. `UpdateHead` schedules `IdleHide` after 1.5 seconds. `IdleHide` cancels hiding
   if playback/queue state becomes active again. While a reportable line is
   available, natural completion outside combat (or hovering the head) postpones
   hiding in 0.5-second checks. `Mark.lua` sets the reporting grace to six seconds.
5. `HideHead` plays an alpha fade lasting 0.35 seconds, then hides the frame.
   `SyncAlpha` explicitly synchronizes both model alpha APIs with frame opacity;
   parent hide resets and clears the portrait.

Source locations: `Portrait.lua:104-117,145-147,169-177,245-259`;
`Head.lua:224-229,387-392,665-671,1018-1027,1052-1059`; `Mark.lua:23`.
If 3D was only an automatic fallback and `head3D` is disabled, the no-playback
branch resets that model instead of keeping it idle through the delay.

Rechecked against installed CatQuest 2.0.8 after the explicit-idle trial. No
`SetDoBlend` calls exist in its Lua files: CatQuest requests idle without explicitly
configuring native blending. This does not prove that native blending is disabled;
its effective default and visible result were not measured in the client.

Both implementations now request idle at audio completion and keep talking
through the final seconds of playback. CatQuest separates that idle request from
the later, shorter fade: normally a 1.5-second hold followed by a 0.35-second fade,
with the report grace able to prolong the hold. TalkingHead Ru explicitly enables
native blending before idle and starts its usual one-second fade immediately,
with no report-button hold. Thus CatQuest exposes the idle transition while the
window is fully opaque, whereas ours combines it with diminishing opacity.
These timings describe final playback with no queued successor; queue/preview
paths can use other visibility rules. The comparison changes no runtime code.
