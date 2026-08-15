import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../', import.meta.url);

test('manifest uses lifecycle hooks and points to existing assets', async () => {
  const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
  assert.equal(manifest.hooks.activate, 'onActivate');
  assert.equal(manifest.hooks.disable, 'onDeactivate');
  await Promise.all([manifest.js, manifest.css].map((path) => readFile(new URL(path, root))));
});

test('extension never uses chat-writing or prompt-injection APIs', async () => {
  const sources = await Promise.all(['index.js', 'src/core.js', 'src/render.js'].map((path) => readFile(new URL(path, root), 'utf8')));
  const joined = sources.join('\n');
  for (const forbidden of ['addOneMessage', 'saveReply', 'setExtensionPrompt', 'setChatMessages', 'injectPrompts', 'responseLength', 'innerHTML', 'insertAdjacentHTML']) {
    assert.equal(joined.includes(forbidden), false, `forbidden surface found: ${forbidden}`);
  }
  assert.match(joined, /generateRaw/);
  assert.match(joined, /textContent/);
});
