import { element } from "./dom.js";
import { rules } from "./generated-rules.js";
import { themeFor } from "./order-rules.js";
function node(tag, value, className = "") {
    const item = document.createElement(tag);
    item.textContent = value;
    item.className = className;
    return item;
}
const gold = (amount) => `${Number(amount.toFixed(3))} 金币`;
export function renderLiveLedger(orders, summary) {
    element("live-ledger-summary").textContent = `已卖出 ${summary.shipped} 单 · 货款到账 ${summary.saleGold} 金币`;
    const legacyCount = Math.max(0, summary.shipped - orders.filter(r => !r.selfOpen).length);
    const legacyPayment = summary.saleGold - orders.reduce((n, r) => n + r.payment, 0);
    const legacy = element("live-ledger-legacy");
    legacy.hidden = !legacyCount && legacyPayment <= 0;
    legacy.textContent = `本场旧版本已完成 ${legacyCount} 单，货款 ${legacyPayment} 金币。旧存档未记录逐单收支；下方从更新后完成的订单开始记录。`;
    element("live-ledger-empty").hidden = orders.length > 0 || legacyCount > 0;
    const rows = orders.map((order, index) => {
        const row = document.createElement("li");
        row.dataset.orderId = order.id;
        const title = node("strong", `${order.selfOpen ? "自拆挑战" : `订单 ${legacyCount + index + 1}`} · ${themeFor(order.themeId).name} ×${order.quantity}`);
        const details = document.createElement("dl");
        const split = summary.refunded ? 0 : order.giftGrossMilli === undefined ? undefined : order.giftGrossMilli * rules.giftShareBps / 10000000;
        const values = [
            ["货款到账", gold(order.payment)], ["卡包成本", gold(order.cost)],
            ["挑战奖励", gold(order.bonus)], ["挑战红包", gold(order.fine)],
            ["礼物预计分成", split === undefined ? "旧订单未记录" : gold(split)],
        ];
        for (const [label, value] of values) {
            const pair = document.createElement("div");
            pair.append(node("dt", label), node("dd", value));
            details.append(pair);
        }
        const income = order.payment - order.cost + order.bonus - order.fine + (split ?? 0);
        const total = node("p", `${split === undefined ? "不含礼物净收益" : "预计净收益"} ${gold(income)}`, "live-ledger-order-net");
        const result = order.outcome === "none" ? "已完成" : order.outcome === "success" ? "挑战成功" : "挑战失败";
        row.append(title, node("small", result), details, total);
        return row;
    });
    element("live-ledger-orders").replaceChildren(...rows);
    element("live-ledger-note").textContent = summary.refunded
        ? "本场礼物已退回，礼物分成按 0 计算。卡包成本仅用于展示利润，不会再次扣款。"
        : "卡包成本按购入单价计算，仅展示利润，不会再次扣款。礼物下播后按整场总额分成取整，逐单分成为预计值。";
}
