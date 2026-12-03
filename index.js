import { getContext } from '../../../st-context.js';
import { extension_settings } from '../../../extensions.js';
import { stripGeminiSignatures } from './filter.js';

const KEY = 'gemini_signature_filter';
const ROOT_ID = 'gsf-settings';
let supported = false, lastStats = null, mountObserver;

function settings() {
    if (!extension_settings[KEY] || typeof extension_settings[KEY] !== 'object') extension_settings[KEY] = { enabled: true };
    if (typeof extension_settings[KEY].enabled !== 'boolean') extension_settings[KEY].enabled = true;
    return extension_settings[KEY];
}

function updateStatus() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;
    const enabled = settings().enabled;
    root.querySelector('#gsf-enabled').checked = enabled;
    root.querySelector('#gsf-enabled').disabled = !supported;
    root.querySelector('#gsf-state').textContent = supported ? (enabled ? 'Включён' : 'Выключен') : 'Недоступен';
    const status = root.querySelector('#gsf-status');
    if (!supported) status.textContent = 'В этой версии нет нужного события Chat Completion. Запросы не изменяются.';
    else if (!enabled) status.textContent = 'Фильтр выключен. Исходящие запросы не изменяются.';
    else if (!lastStats) status.textContent = 'Ожидает следующей отправки Gemini.';
    else status.textContent = 'Последняя отправка Gemini: удалено полей — ' + lastStats.fields + ', символов сигнатур — ' + lastStats.characters.toLocaleString('ru-RU') + '. Это не число токенов.';
}

function filterOutgoingRequest(payload) {
    if (!settings().enabled) return;
    const stats = stripGeminiSignatures(payload);
    if (!stats.applicable) return;
    lastStats = stats;
    updateStatus();
}

function mountSettings() {
    if (document.getElementById(ROOT_ID)) return true;
    const target = document.getElementById('extensions_settings');
    if (!target) return false;
    const root = document.createElement('details');
    root.id = ROOT_ID;
    root.innerHTML = '<summary><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16l-6 7v7l-4 3V11Z"/><path d="m4 20 16-16"/></svg><span>Фильтр сигнатур Gemini</span><span id="gsf-state"></span></summary><div class="gsf-body"><label class="gsf-option"><input id="gsf-enabled" type="checkbox"><span class="gsf-box" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 4 4L19 6"/></svg></span><span>Не отправлять сигнатуры Gemini</span></label><p>Убирает зашифрованные сигнатуры из исходящих запросов. Новые ответы и история не изменяются. Мышление модели не отключается.</p><p id="gsf-status" role="status" aria-live="polite"></p><details class="gsf-notes"><summary>Совместимость</summary><p>Штатный путь Chat Completion: Google AI Studio, Vertex AI, OpenRouter и совместимые подключения с Gemini в имени модели. Отдельные запросы других расширений могут не проходить через этот фильтр.</p><p>Некоторые провайдеры требуют настоящие сигнатуры для инструментов или изображений. При ошибке такого запроса выключи фильтр. Сервер может подставлять короткий служебный маркер вместо длинной сигнатуры.</p><p>Это личная настройка пользователя, не правка config.yaml. Хостинг должен разрешать установку сторонних расширений.</p></details></div>';
    root.querySelector('#gsf-enabled').addEventListener('change', event => {
        settings().enabled = event.target.checked;
        getContext().saveSettingsDebounced();
        updateStatus();
    });
    target.append(root);
    updateStatus();
    return true;
}

function init() {
    const ctx = getContext();
    settings();
    const event = ctx.eventTypes?.CHAT_COMPLETION_SETTINGS_READY;
    supported = !!event && typeof ctx.eventSource?.on === 'function';
    if (supported) {
        const registerLast = () => {
            if (typeof ctx.eventSource.makeLast === 'function') ctx.eventSource.makeLast(event, filterOutgoingRequest);
            else { ctx.eventSource.removeListener?.(event, filterOutgoingRequest); ctx.eventSource.on(event, filterOutgoingRequest); }
        };
        registerLast();
        if (ctx.eventTypes.APP_READY) ctx.eventSource.on(ctx.eventTypes.APP_READY, registerLast);
    }
    if (!mountSettings()) {
        mountObserver = new MutationObserver(() => { if (mountSettings()) mountObserver.disconnect(); });
        mountObserver.observe(document.body, { childList: true, subtree: true });
    }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
window.addEventListener('pagehide', () => mountObserver?.disconnect(), { once: true });
