import {
  DEFAULT_SETTINGS,
  buildGenerationPrompt,
  normalizeSettings,
  parseGeneratedPayload,
  selectRecentMessages,
} from './src/core.js';
import { renderFeed } from './src/render.js';

const MODULE_ID = 'ambient-social-feed';
const ROOT_ID = `${MODULE_ID}-root`;
const state = { cleanupChatListener: null, generationId: 0 };

function getContext() {
  const context = globalThis.SillyTavern?.getContext?.();
  if (!context) throw new Error('SillyTavern 上下文不可用。');
  return context;
}

function assertCapabilities(context) {
  if (typeof context.generateRaw !== 'function') {
    throw new Error('当前 SillyTavern 缺少 generateRaw，请升级至 1.18.0 或更高版本。');
  }
  if (typeof context.getCharacterCardFields !== 'function') {
    throw new Error('当前 SillyTavern 缺少角色卡字段读取能力。');
  }
  if (!context.extensionSettings || typeof context.extensionSettings !== 'object') {
    throw new Error('当前 SillyTavern 缺少扩展设置存储能力。');
  }
}

function initializeSettings(context) {
  const current = context.extensionSettings?.[MODULE_ID] ?? {};
  const settings = normalizeSettings({ ...DEFAULT_SETTINGS, ...current });
  context.extensionSettings[MODULE_ID] = settings;
  return settings;
}

function saveSettings(context, root) {
  const settings = normalizeSettings({
    mode: root.querySelector('[data-field="mode"]').value,
    recentRounds: root.querySelector('[data-field="recentRounds"]').value,
  });
  context.extensionSettings[MODULE_ID] = settings;
  context.saveSettingsDebounced?.();
  return settings;
}

function setPanelOpen(root, open) {
  const panel = root.querySelector('.asf-panel');
  const launcher = root.querySelector('.asf-launcher');
  panel.hidden = !open;
  launcher.setAttribute('aria-expanded', String(open));
  if (open) root.querySelector('[data-field="mode"]').focus();
}

function setStatus(root, message, kind = 'info') {
  const status = root.querySelector('.asf-status');
  status.textContent = message;
  status.dataset.kind = kind;
}

function clearOutput(root, message = '生成内容仅保留在此面板，刷新或切换聊天后会清空。') {
  root.querySelector('.asf-output').replaceChildren();
  setStatus(root, message);
}

function makeSelect(labelText, field, options, selected) {
  const label = document.createElement('label');
  label.className = 'asf-field';
  const caption = document.createElement('span');
  caption.textContent = labelText;
  const select = document.createElement('select');
  select.dataset.field = field;
  for (const [value, labelValue] of options) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = labelValue;
    option.selected = value === selected;
    select.append(option);
  }
  label.append(caption, select);
  return label;
}

function makeNumber(labelText, field, min, max, value) {
  const label = document.createElement('label');
  label.className = 'asf-field';
  const caption = document.createElement('span');
  caption.textContent = labelText;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = String(min);
  input.max = String(max);
  input.step = '1';
  input.value = String(value);
  input.dataset.field = field;
  label.append(caption, input);
  return label;
}

function createInterface(settings) {
  const root = document.createElement('div');
  root.id = ROOT_ID;
  root.dataset.extensionId = MODULE_ID;

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'asf-launcher';
  launcher.setAttribute('aria-controls', `${MODULE_ID}-panel`);
  launcher.setAttribute('aria-expanded', 'false');
  launcher.title = '打开场外回声';
  launcher.textContent = '◉';

  const panel = document.createElement('section');
  panel.id = `${MODULE_ID}-panel`;
  panel.className = 'asf-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', '场外回声生成器');

  const header = document.createElement('header');
  header.className = 'asf-header';
  const heading = document.createElement('div');
  const eyebrow = document.createElement('span');
  eyebrow.className = 'asf-eyebrow';
  eyebrow.textContent = 'AMBIENT FEED';
  const title = document.createElement('h2');
  title.textContent = '场外回声';
  const subtitle = document.createElement('p');
  subtitle.textContent = '把角色与最近剧情投射成豆瓣或微博切片';
  heading.append(eyebrow, title, subtitle);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'asf-icon-button';
  close.dataset.action = 'close';
  close.setAttribute('aria-label', '关闭');
  close.textContent = '×';
  header.append(heading, close);

  const controls = document.createElement('div');
  controls.className = 'asf-controls';
  controls.append(
    makeSelect('内容形态', 'mode', [['forum', '豆瓣小组'], ['weibo', '微博']], settings.mode),
    makeNumber('固定上下文', 'recentRounds', 6, 6, settings.recentRounds),
  );

  const actions = document.createElement('div');
  actions.className = 'asf-actions';
  const generate = document.createElement('button');
  generate.type = 'button';
  generate.className = 'asf-primary';
  generate.dataset.action = 'generate';
  generate.textContent = '生成 3 篇场外内容';
  const clear = document.createElement('button');
  clear.type = 'button';
  clear.className = 'asf-secondary';
  clear.dataset.action = 'clear';
  clear.textContent = '清空';
  actions.append(generate, clear);

  const privacy = document.createElement('p');
  privacy.className = 'asf-privacy';
  privacy.textContent = '仅后台生成与本地展示：不写入消息、不注入提示词、不保存生成结果。';
  const status = document.createElement('p');
  status.className = 'asf-status';
  status.setAttribute('aria-live', 'polite');
  const output = document.createElement('div');
  output.className = 'asf-output';

  panel.append(header, controls, actions, privacy, status, output);
  root.append(launcher, panel);
  clearOutput(root);
  return root;
}

async function generateFeed(root) {
  // API provenance (high confidence): SillyTavern 1.18.0, commit 8172dcd0,
  // public/scripts/st-context.js and public/script.js. Runtime behavior is still a live gate.
  const context = getContext();
  assertCapabilities(context);
  if (context.groupId) throw new Error('当前版本暂不支持群聊，请切换到单角色聊天。');
  const characterId = Number(context.characterId);
  if (!Number.isInteger(characterId) || characterId < 0) throw new Error('请先打开一个角色聊天。');

  const settings = saveSettings(context, root);
  const recentMessages = selectRecentMessages(context.chat, settings.recentRounds);
  const card = context.getCharacterCardFields({ chid: characterId });
  const prompt = buildGenerationPrompt({ mode: settings.mode, characterName: context.name2 || '角色', card, recentMessages });
  const generationId = ++state.generationId;
  const button = root.querySelector('[data-action="generate"]');
  button.disabled = true;
  button.textContent = '正在采集回声…';
  setStatus(root, '正在根据角色卡与最近 6 轮生成“平衡、吹、黑”3 篇…');

  try {
    const raw = await context.generateRaw({ prompt, trimNames: false });
    if (generationId !== state.generationId || !root.isConnected) return;
    const payload = parseGeneratedPayload(raw, settings.mode);
    root.querySelector('.asf-output').replaceChildren(renderFeed(payload, settings.mode));
    setStatus(root, '3 篇生成完成：平衡、吹、黑。结果均未写入聊天上下文。', 'success');
  } finally {
    if (generationId === state.generationId && root.isConnected) {
      button.disabled = false;
      button.textContent = '生成 3 篇场外内容';
    }
  }
}

function bindInterface(root) {
  root.querySelector('.asf-launcher').addEventListener('click', () => setPanelOpen(root, root.querySelector('.asf-panel').hidden));
  root.querySelector('[data-action="close"]').addEventListener('click', () => setPanelOpen(root, false));
  root.querySelector('[data-action="clear"]').addEventListener('click', () => clearOutput(root));
  root.querySelector('[data-action="generate"]').addEventListener('click', async () => {
    try {
      await generateFeed(root);
    } catch (error) {
      setStatus(root, error instanceof Error ? error.message : String(error), 'error');
    }
  });
  root.querySelectorAll('[data-field]').forEach((control) => control.addEventListener('change', () => saveSettings(getContext(), root)));
}

function subscribeToChatChanges(context, root) {
  const eventName = context.eventTypes?.CHAT_CHANGED;
  if (!eventName || typeof context.eventSource?.on !== 'function') return null;
  const handler = () => {
    state.generationId += 1;
    clearOutput(root, '聊天已切换；上一份场外内容已清空。');
  };
  context.eventSource.on(eventName, handler);
  return () => context.eventSource.removeListener?.(eventName, handler);
}

export function onActivate() {
  if (document.getElementById(ROOT_ID)) return;
  const context = getContext();
  assertCapabilities(context);
  const root = createInterface(initializeSettings(context));
  bindInterface(root);
  document.body.append(root);
  state.cleanupChatListener = subscribeToChatChanges(context, root);
}

export function onDeactivate() {
  state.generationId += 1;
  state.cleanupChatListener?.();
  state.cleanupChatListener = null;
  document.getElementById(ROOT_ID)?.remove();
}
