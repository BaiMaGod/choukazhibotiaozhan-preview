import { element } from "./dom.js";
import { rules } from "./generated-rules.js";
import { totalStock } from "./order-rules.js";
import { cardImage, shopPackArt } from "./room-ui.js";
import { teachingRarities } from "./teaching-rules.js";
const compact = new Intl.NumberFormat("zh-CN", { notation: "compact", maximumSignificantDigits: 3 });
// The checklist and pack preview always show the exact, unabridged quantities.
function shortAmount(value) {
    return value < 10000 ? String(value) : compact.format(value);
}
function text(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
}
function showDetail(title, ...content) {
    const dialog = element("prep-detail");
    element("prep-detail-title").textContent = title;
    const body = element("prep-detail-content");
    body.replaceChildren(...content);
    dialog.showModal();
    body.scrollTop = 0;
}
function inventoryTile(theme, count) {
    const template = element("prep-tile");
    const tile = template.content.firstElementChild.cloneNode(true);
    const [name, series] = theme.name.split("·");
    const pack = shopPackArt(theme.id);
    tile.dataset.theme = theme.id;
    tile.style.setProperty("--cover", `url("${pack}")`);
    const stage = tile.querySelector(".prep-stage");
    for (const card of theme.cards.slice(-2)) {
        const art = cardImage(card, "prep-sample");
        if (art)
            stage.prepend(art);
    }
    tile.querySelector("strong").textContent = name;
    tile.querySelector("small").textContent = series;
    const quantity = tile.querySelector("b");
    quantity.textContent = shortAmount(count);
    quantity.classList.toggle("prep-long", quantity.textContent.length > 3);
    tile.setAttribute("aria-label", `查看${theme.name}，库存 ${count} 包`);
    tile.onclick = () => {
        const image = document.createElement("img");
        image.src = pack;
        image.alt = theme.name + "卡包";
        showDetail(theme.name, image, text("strong", `未拆库存 ${count} 包`), text("p", `本系列共 ${theme.cards.length} 张卡牌，每包 ${theme.cost} 金币。`));
    };
    return tile;
}
function setupInventory(stock) {
    const grid = element("prep-inventory");
    grid.replaceChildren(...rules.themes.map(theme => inventoryTile(theme, stock[theme.id])));
    const turn = element("prep-page-turn");
    const page = text("span", "");
    page.className = "prep-page-number";
    turn.querySelector(".prep-page-number")?.remove();
    turn.append(page);
    const atEnd = () => grid.scrollLeft + grid.clientWidth >= grid.scrollWidth - 1;
    function updateArrow(back) {
        page.textContent = back ? "2/2" : "1/2";
        turn.dataset.back = String(back);
        turn.setAttribute("aria-label", back ? "卡包库存一览，返回前四款" : "卡包库存一览，查看后续卡包");
    }
    updateArrow(false);
    grid.onscroll = () => updateArrow(atEnd());
    turn.onclick = () => grid.scrollTo({ left: atEnd() ? 0 : grid.scrollWidth });
}
function checklist(stock, total) {
    const list = document.createElement("ul");
    for (const theme of rules.themes) {
        const row = document.createElement("li");
        row.append(text("span", theme.name), text("strong", stock[theme.id] + " 包"));
        list.append(row);
    }
    showDetail("开播清单", list, text("strong", `合计 ${total} 包`), text("p", total ? `本场消耗 ${rules.stamina.spend} 点体力，未拆卡包下播后保留。` : "请先去卡包商店进货。"));
}
export function renderPrep({ stock, wallet, fans, stamina, tutorial }, settings) {
    const total = totalStock(stock);
    const { max, spend } = rules.stamina;
    const lesson = `教学订单先拆 ${teachingRarities.length} 包，\n发货后就能下播啦！`;
    const intro = tutorial ? lesson : total === 1 ? "只剩 1 包，首轮会有\n能接的单，发货后下播。" : "按订单和挑战拆包，\n没拆完的下次还能用！";
    setupInventory(stock);
    const balance = () => showDetail("金币与粉丝", text("strong", `金币 ${wallet} · 粉丝 ${fans}`), text("p", "金币可以在卡包商店进货。积累粉丝可以解锁新卡包和天赋。"));
    for (const [id, label, amount] of [["prep-coins", "金币", wallet], ["prep-fans", "粉丝", fans]]) {
        const button = element(id);
        button.textContent = shortAmount(amount);
        button.classList.toggle("prep-long", button.textContent.length > 4);
        button.setAttribute("aria-label", `${label} ${amount}，查看说明`);
        button.onclick = balance;
    }
    element("prep-settings").onclick = settings;
    element("prep-mail").onclick = () => showDetail("开播提示", text("p", tutorial ? lesson.replace("\n", "") : "开播后可以接单、完成挑战。"), text("p", `确认开播会消耗 ${spend} 点体力，并自动带入全部未拆卡包。取消不消耗体力。`), text("p", "直播中不能补货，下播时没拆的卡包会保留在库存里。"));
    element("prep-list").onclick = () => checklist(stock, total);
    const count = element("prep-count");
    count.textContent = shortAmount(total);
    count.classList.toggle("prep-long", count.textContent.length > 3);
    count.setAttribute("aria-label", String(total));
    element("prep-stamina").textContent = total ? `消耗 ${spend} 点` : "不扣体力";
    // Stamina can recover while the player is reading the page. Keep the shelf position.
    const meter = element("prep-meter");
    meter.max = max;
    let last;
    function syncStamina(current) {
        if (last === current)
            return;
        last = current;
        meter.value = current;
        element("prep-energy").textContent = `体力 ${current}/${max}`;
        const tired = current < spend;
        element("prep-remaining").textContent = !total ? "暂无库存" : tired ? "体力不足" : `开播后剩余 ${current - spend} 点`;
        element("prep-hint").textContent = !total ? "还没有卡包，\n先去卡包商店进货吧！"
            : tired ? "体力不足，\n等体力恢复后再开播吧！" : intro;
        const start = element("confirm-start");
        start.disabled = !!total && tired;
        start.value = total ? "start" : "shop";
        start.textContent = total ? "确认开播" : "去补货";
    }
    syncStamina(stamina);
    return syncStamina;
}
