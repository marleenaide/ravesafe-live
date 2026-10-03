import assert from "node:assert/strict";
import { GeminiLiveVoice } from "../src/lib/geminiLiveClient.ts";
const track = { enabled: true };
let processor;
let sent = 0;
let stopped = 0;
let ended = 0;
const node = { connect() {}, disconnect() {} };
class FakeContext {
  sampleRate = 16000;
  destination = {};
  createMediaStreamSource() {
    return node;
  }
  createScriptProcessor() {
    return (processor = { ...node, onaudioprocess: null });
  }
  createGain() {
    return { ...node, gain: { value: 1 } };
  }
}
globalThis.window = { AudioContext: FakeContext };
const voice = new GeminiLiveVoice();
voice.session = {
  sendRealtimeInput(input) {
    if (input.audio) sent++;
    else if (input.audioStreamEnd) ended++;
  },
};
voice.sources.add({
  stop() {
    stopped++;
  },
});
voice.startMic({
  getAudioTracks() {
    return [track];
  },
});
const event = {
  inputBuffer: {
    getChannelData() {
      return new Float32Array(4096);
    },
  },
};
processor.onaudioprocess(event);
assert.equal(sent, 1);
voice.setMicMuted(true);
assert.equal(track.enabled, false);
assert.equal(ended, 1, "muting flushes the current audio turn");
voice.setMicMuted(true);
assert.equal(ended, 1, "reapplying mute does not flush twice");
processor.onaudioprocess(event);
assert.equal(sent, 1, "muted input must not reach the live session");
assert.equal(stopped, 0, "muting must preserve response playback");
voice.setMicMuted(false);
assert.equal(track.enabled, true);
processor.onaudioprocess(event);
assert.equal(sent, 2, "unmuting resumes the same session");
assert.equal(stopped, 0);
console.log("Live microphone mute regression passed");
