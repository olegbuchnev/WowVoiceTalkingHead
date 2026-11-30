const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const luaparse = require('luaparse');
const root = path.resolve(__dirname, '..');
const source = path.join(root, 'src');
let parsed = 0;
for (const dir of [source, __dirname]) {
  for (const file of fs.readdirSync(dir).filter(name => name.endsWith('.lua'))) {
    luaparse.parse(fs.readFileSync(path.join(dir, file), 'utf8'), { luaVersion: '5.1' });
    parsed++;
  }
}
console.log(`Lua 5.1 syntax validated: ${parsed} files.`);
for (const runner of [
  'validate-audio-import.js',
  'validate-quest-texts.js',
  'validate-wayfarer-metadata.js',
  'validate-wayfarer-integration.js',
  'validate-wayfarer-ru.js',
  'validate-wayfarer-radio.js',
  'validate-wayfarer-tracker-offer.js',
  'validate-library-popup-history.js',
  'validate-catquest-silence.js',
  'validate-library-integration.js',
  'validate-vote-invite.js',
  'validate-ranking.js',
  'validate-classic-metadata.js',
  'validate-audio-recording-history.js',
  'validate-localization.js',
  'validate-site.js',
  'validate-audio-assets.js',
  'validate-speakers.js',
  'validate-wowhead-model-map.js',
  'validate-forever-pins-speakers.js',
  'validate-voice-group-portraits.js',
  'validate-wayfarer-speakers.js',
  'validate-catquest-speakers.js',
  'validate-wowvoice-integration.js',
  'validate-legacy-blocker.js',
  'validate-full.js', 'validate-portrait.js', 'validate-player-preview.js',
  'validate-block-scroll.js', 'validate-subtitles.js', 'validate-item-speaker.js',
  'validate-local-debug.js',
  'validate-queue-lab.js',
]) {
  const result = spawnSync(process.execPath, [path.join(__dirname, runner), source], {
    cwd: root, stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
