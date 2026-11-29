import { element } from "./dom.js";
import { rules } from "./generated-rules.js";
import { heldCoupons } from "./challenges.js";
import { describeTeachingReward } from "./teaching-rules.js";
const asset = (name) => `./assets/ui/backpack-v1/${name}.webp`;
const couponNames = { grade: "品级指定券", card: "卡面指定券", upgrade: "升品券" };
function buffIcon(key) {
    if (key.includes("heat"))
        return "buff-heat";
    if (key.includes("gift") || key === "viewer_bps")
        return "buff-gift";
    if (key.includes("order") || key === "high_weight")
        return "buff-order";
    if (key.includes("success") || key === "fans_flat")
        return "buff-challenge";
    return "buff-draw";
}
export function rewardIcon(reward) {
    const image = document.createElement("img");
    image.src = asset(reward.kind === "coupon" ? `coupon-${reward.key}` : buffIcon(reward.key));
    image.alt = "";
    image.className = "backpack-reward-icon";
    image.width = 80;
    image.height = 80;
    return image;
}
function text(tag, value, className = "") {
    const node = document.createElement(tag);
    node.textContent = value;
    node.className = className;
    return node;
}
export function renderLiveStock(stock, reserved) {
    const stocked = rules.themes.filter(theme => (stock[theme.id] ?? 0) > 0);
    let total = 0, heldTotal = 0;
    const rows = stocked.map(theme => {
        const count = stock[theme.id];
        const held = reserved(theme.id);
        total += count;
        heldTotal += held;
        const row = document.createElement("li");
        row.className = "backpack-pack";
        row.dataset.theme = theme.id;
        const art = document.createElement("div");
        art.className = "backpack-pack-art";
        const image = document.createElement("img");
        image.src = rules.art.packs[theme.id];
        image.alt = `${theme.name}卡包封面`;
        image.width = 112;
        image.height = 156;
        art.append(image, text("span", `×${count}`, "backpack-pack-count"));
        const [title, subtitle] = theme.name.split("·");
        const name = text("strong", title, "backpack-pack-name");
        const counts = document.createElement("div");
        counts.className = "backpack-pack-stock";
        counts.append(text("span", `可接 ${count - held}`, "stock-available"), text("span", `预留 ${held}`, held ? "stock-held" : "stock-idle"));
        row.append(art, name, text("small", subtitle ?? "主题卡包"), counts);
        row.setAttribute("aria-label", `${theme.name}，未拆 ${count} 包，可接 ${count - held} 包，预留 ${held} 包`);
        return row;
    });
    element("live-stock-list").replaceChildren(...rows);
    element("live-stock-list").hidden = !rows.length;
    element("live-stock-empty").hidden = !!rows.length;
    const stats = [["未拆卡包", total], ["可接下一单", total - heldTotal], ["当前预留", heldTotal]];
    element("live-stock-summary").replaceChildren(...stats.map(([label, value]) => {
        const cell = document.createElement("div");
        cell.append(text("strong", String(value)), text("span", label));
        return cell;
    }));
    element("live-stock-count").textContent = String(total);
    element("live-inventory").setAttribute("aria-label", `库存，${total} 包未拆`);
}
let selectedCoupon = "";
export function renderLiveItems(rewards, spentCoupons = []) {
    const coupons = heldCoupons(rewards, spentCoupons);
    const badge = element("live-item-count");
    badge.hidden = coupons.length === 0;
    badge.textContent = String(coupons.length);
    element("live-items").setAttribute("aria-label", `道具，${coupons.length} 张券`);
    element("live-item-total").textContent = `${coupons.length} 张`;
    element("live-item-empty").hidden = coupons.length > 0;
    const groups = new Map();
    for (const coupon of coupons) {
        const key = `${coupon.key}/${coupon.rarity}`;
        const group = groups.get(key);
        if (group)
            group.quantity++;
        else
            groups.set(key, { reward: coupon, quantity: 1 });
    }
    if (!groups.has(selectedCoupon))
        selectedCoupon = groups.keys().next().value ?? "";
    const detail = element("live-item-detail");
    const list = element("live-item-list");
    list.hidden = !groups.size;
    detail.hidden = !groups.size;
    const buttons = [];
    function select(key) {
        selectedCoupon = key;
        const { reward, quantity } = groups.get(key);
        for (const button of buttons)
            button.setAttribute("aria-pressed", String(button.dataset.key === key));
        const copy = document.createElement("div");
        const description = reward.key === "grade" ? `撕包前使用，本包第 5 张至少为 ${reward.rarity}。`
            : reward.key === "card" ? `撕包前使用，指定本主题一张不高于 ${reward.rarity} 的卡，放入本包第 5 张。`
                : `整包揭晓后、奖励结算前使用，将一张低于 ${reward.rarity} 的卡提升一档。`;
        copy.append(text("strong", `${reward.rarity} ${couponNames[reward.key]}`), text("p", description), text("small", `持有 ${quantity} 张 · 使用时会显示对应操作`));
        detail.dataset.rarity = reward.rarity;
        detail.replaceChildren(rewardIcon(reward), copy);
    }
    list.replaceChildren(...Array.from(groups, ([key, { reward, quantity }]) => {
        const row = document.createElement("li");
        const button = document.createElement("button");
        buttons.push(button);
        button.type = "button";
        button.className = "backpack-item";
        button.dataset.key = key;
        button.dataset.rarity = reward.rarity;
        button.setAttribute("aria-label", `${reward.rarity} ${couponNames[reward.key]}，${quantity} 张`);
        button.onclick = () => select(key);
        const tile = document.createElement("span");
        tile.className = "backpack-item-tile";
        tile.append(text("span", reward.rarity, "backpack-item-grade"), rewardIcon(reward), text("b", `×${quantity}`, "backpack-item-count"));
        button.append(tile, text("span", couponNames[reward.key], "backpack-item-name"));
        row.append(button);
        return row;
    }));
    if (groups.size)
        select(selectedCoupon);
    const buffs = new Map();
    for (const reward of rewards) {
        if (reward.kind !== "buff")
            continue;
        const group = buffs.get(reward.key);
        if (group) {
            group.reward.amount += reward.amount;
            group.layers++;
        }
        else
            buffs.set(reward.key, { reward: { ...reward }, layers: 1 });
    }
    element("live-active-buffs").hidden = buffs.size === 0;
    element("live-buff-list").replaceChildren(...Array.from(buffs.values(), ({ reward, layers }) => {
        const row = document.createElement("li");
        const copy = document.createElement("div");
        copy.append(text("strong", describeTeachingReward(reward)), text("small", `已叠加 ${layers} 层`));
        row.append(rewardIcon(reward), copy);
        return row;
    }));
}
