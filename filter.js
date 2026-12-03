const SIGNATURE_KEYS = ['signature', 'thoughtSignature', 'thought_signature', 'reasoning_signature', 'reasoningSignature'];
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function isGeminiRequest(payload) {
    if (!record(payload)) return false;
    const source = String(payload.chat_completion_source || '').toLowerCase();
    return source === 'makersuite' || source === 'vertexai' || /gemini/i.test(String(payload.model || ''));
}

function noteRemoval(value, stats) {
    stats.fields++;
    if (typeof value === 'string') stats.characters += value.length;
}

function stripNode(node, stats) {
    if (!record(node)) return node;
    let output = node;
    const set = (key, value, remove = false) => {
        if (output === node) output = { ...node };
        if (remove) delete output[key]; else output[key] = value;
    };
    for (const key of SIGNATURE_KEYS) {
        if (!own(node, key)) continue;
        noteRemoval(node[key], stats);
        set(key, undefined, true);
    }
    if (Array.isArray(node.reasoning_details)) {
        const details = [];
        let changed = false;
        for (const detail of node.reasoning_details) {
            if (record(detail) && detail.type === 'reasoning.encrypted') {
                noteRemoval(detail.data, stats);
                changed = true;
            } else {
                details.push(detail);
            }
        }
        if (changed) set('reasoning_details', details, details.length === 0);
    }
    if (record(node.extra_content) && record(node.extra_content.google)) {
        const google = stripSignatureFields(node.extra_content.google, stats);
        if (google !== node.extra_content.google) set('extra_content', { ...node.extra_content, google });
    }
    return output;
}

function stripSignatureFields(node, stats) {
    let output = node;
    for (const key of SIGNATURE_KEYS) {
        if (!own(node, key)) continue;
        if (output === node) output = { ...node };
        noteRemoval(node[key], stats);
        delete output[key];
    }
    return output;
}

function stripArray(items, stats) {
    let output = items;
    items.forEach((item, index) => {
        const cleaned = stripNode(item, stats);
        if (cleaned === item) return;
        if (output === items) output = items.slice();
        output[index] = cleaned;
    });
    return output;
}

function stripMessage(message, stats) {
    if (!record(message) || !['assistant', 'model'].includes(message.role)) return message;
    const before = stats.fields;
    let output = stripNode(message, stats);
    const set = (key, value) => {
        if (output === message) output = { ...message };
        output[key] = value;
    };
    for (const key of ['tool_calls', 'parts']) {
        if (!Array.isArray(message[key])) continue;
        const cleaned = stripArray(message[key], stats);
        if (cleaned !== message[key]) set(key, cleaned);
    }
    if (Array.isArray(message.content)) {
        const cleaned = stripArray(message.content, stats);
        if (cleaned !== message.content) set('content', cleaned);
    } else if (record(message.content) && Array.isArray(message.content.parts)) {
        const cleaned = stripArray(message.content.parts, stats);
        if (cleaned !== message.content.parts) set('content', { ...message.content, parts: cleaned });
    }
    if (stats.fields !== before) stats.messages++;
    return output;
}

export function stripGeminiSignatures(payload) {
    const stats = { applicable: isGeminiRequest(payload), fields: 0, characters: 0, messages: 0 };
    if (!stats.applicable) return stats;
    for (const key of ['messages', 'contents']) {
        const messages = payload[key];
        if (!Array.isArray(messages)) continue;
        let output = messages;
        messages.forEach((message, index) => {
            const cleaned = stripMessage(message, stats);
            if (cleaned === message) return;
            if (output === messages) output = messages.slice();
            output[index] = cleaned;
        });
        if (output !== messages) payload[key] = output;
    }
    return stats;
}
