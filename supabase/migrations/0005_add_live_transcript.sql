-- Live transcript relay (see live-transcript-plan.md): the relay server
-- appends "Speaker: text" lines here as Deepgram transcribes each Twilio
-- media-stream track in real time. /api/actions/[id] falls back to this
-- column while the call is still in progress and ElevenLabs' own transcript
-- is (as always) still empty.
alter table actions add column if not exists live_transcript text not null default '';
