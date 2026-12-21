function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * 生成与后端礼包 ID 风格一致的 16 位数字 ID（毫秒时间戳 * 1000 + 递增序号，保证同一毫秒内不重复）
 * @returns {number}
 */
let lastNumericId = 0;

function generateNumericId() {
    const base = Math.floor(Date.now() * 1000 / 100) * 100;
    lastNumericId = Math.max(base, lastNumericId + 100);
    return lastNumericId;
}

export { generateId, generateNumericId };