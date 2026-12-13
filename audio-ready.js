// Generated from MP3s that exist. ElevenLabs languages left out are not requested.
export const readyAudio = [];

export function isAudioReady(track) {
  if (!track || track.provider !== 'elevenlabs') return true;
  return readyAudio.includes(track.id + '/' + track.lang);
}
