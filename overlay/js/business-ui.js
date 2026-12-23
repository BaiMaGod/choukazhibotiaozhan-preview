import { availableStock, candidateRemovalSealed, remainingStockCapacity, removalFee } from "./business.js";
import { element } from "./dom.js";
import { confirmAction } from "./confirmation.js";
import { rules } from "./generated-rules.js";
import { themeFor } from "./order-rules.js";
import { cardImage, packImage, roomButton, roomImage, roomTab, roomTabs, shopPackArt, syncPageHud } from "./room-ui.js";
import { describeTeachingReward } from "./teaching-rules.js";
function targetCard(order) {
    const goal = order.challenge?.goal;
    return goal?.kind === "card" ? themeFor(order.themeId)?.cards.find(card => card.id === goal.cardId) : undefined;
}
export function goalLabel(order) {
    const goal = order.challenge?.goal;
    if (!goal)
        return "";
    if (goal.kind === "heat")
        return `新增 ${goal.exactTarget ?? goal.target} 热度`;
    if (goal.kind === "count")
        return `抽到 ${goal.target} 张 ${goal.rarity} 或以上`;
    return `抽到「${targetCard(order)?.name ?? goal.cardId}」`;
}
export function challengeCardArt(order) {
    const card = targetCard(order);
    const path = card && rules.art.cards[card.id];
    if (!card || !path)
        return;
    const art = new Image();
    art.className = "challenge-card-art";
    art.src = path;
    art.alt = `目标卡面：${card.name}`;
    art.loading = "lazy";
    return art;
}
let shopFilter;
let shopSelection = rules.starter.id;
let shopPage = 0;
const shopLabels = ["晒太阳", "晚安电台", "河畔微风", "天空旅行", "星光来信", "静夜森林", "四季花语"];
const shopIcons = ["✦", "☾", "❀", "♧", "✉", "✧", "❁"];
const grades = ["N", "R", "SR", "SSR", "UR"];
export function renderMarket(profile, busy, send) {
    if (!element("market").open && !Object.values(profile.stock).some(Boolean)) {
        shopSelection = rules.starter.id;
        shopFilter = undefined;
        shopPage = 0;
    }
    element("market-balance").textContent = `余额 ${profile.wallet} 金币 · 历史最高粉丝 ${profile.peakFans}`;
    syncPageHud(element("market"), profile);
    const list = element("market-list");
    const render = () => {
        const tabs = roomTabs("商店主题");
        tabs.classList.add("shop-theme-tabs");
        tabs.append(roomTab("★ 全部", !shopFilter, () => { shopFilter = undefined; shopPage = 0; shopSelection = rules.themes[0].id; render(); }));
        for (const [index, theme] of rules.themes.entries()) {
            const tab = roomTab(`${shopIcons[index]} ${shopLabels[index]}`, shopFilter === theme.id, () => {
                shopFilter = shopSelection = theme.id;
                render();
            });
            tab.title = theme.name;
            tab.setAttribute("aria-label", theme.name);
            tabs.append(tab);
        }
        const items = shopFilter ? rules.themes.filter(theme => theme.id === shopFilter)
            : rules.themes.slice(shopPage * 4, shopPage * 4 + 4);
        const grid = document.createElement("div");
        grid.className = "shop-shelves";
        for (const theme of items) {
            const locked = profile.peakFans < theme.unlock_fans;
            const tile = document.createElement("article");
            tile.dataset.theme = theme.id;
            const button = roomTab("", shopSelection === theme.id, () => { shopSelection = theme.id; render(); });
            button.className = "shop-product";
            button.dataset.locked = String(locked);
            const gallery = document.createElement("span");
            gallery.className = "shop-display";
            const pack = packImage(theme.id, "shop-pack-art");
            if (pack) {
                const wrapper = document.createElement("span");
                wrapper.className = "shop-pack-wrap";
                const packaged = new Image();
                packaged.src = shopPackArt(theme.id);
                packaged.className = "shop-complete-pack";
                packaged.alt = `${theme.name}主题包装`;
                wrapper.append(packaged);
                gallery.append(wrapper);
            }
            for (const card of theme.cards.slice(-3)) {
                const art = cardImage(card, "shop-example");
                if (art)
                    gallery.append(art);
            }
            if (locked) {
                const lock = document.createElement("span");
                lock.className = "shop-lock";
                lock.setAttribute("aria-hidden", "true");
                const lockArt = new Image();
                lockArt.src = "./assets/ui/shop-lock-chain.webp";
                lockArt.alt = "";
                lockArt.className = "shop-lock-art";
                lock.append(lockArt);
                const gate = document.createElement("span");
                gate.textContent = `${theme.unlock_fans} 粉丝解锁`;
                lock.append(gate);
                gallery.append(lock);
            }
            if (shopSelection === theme.id) {
                const badge = document.createElement("span");
                badge.className = "shop-badge";
                badge.textContent = "精选";
                button.append(badge);
            }
            const name = document.createElement("strong");
            name.textContent = theme.name;
            const status = document.createElement("small");
            status.textContent = locked ? `还需 ${theme.unlock_fans - profile.peakFans} 粉丝` : `库存 ${profile.stock[theme.id]} 包`;
            const price = document.createElement("b");
            price.innerHTML = `<span class="shop-coin" aria-hidden="true"></span>${theme.cost}`;
            button.append(gallery, name, status, price);
            tile.append(button);
            grid.append(tile);
        }
        const switcher = roomTabs("商店货架");
        switcher.classList.add("shop-page-switch");
        if (shopFilter) {
            grid.classList.add("single-theme");
            const item = items[0];
            const owned = item.cards.filter(card => profile.owned?.[card.id]).length;
            const stats = document.createElement("p");
            stats.textContent = `拥有 ${profile.stock[item.id]} 包 · 已收藏 ${owned}/${item.cards.length} 种`;
            grid.append(stats);
        }
        else {
            const last = Math.ceil(rules.themes.length / 4) - 1;
            const turn = (direction) => {
                const page = shopPage + direction;
                if (page < 0 || page > last)
                    return;
                shopPage = page;
                shopSelection = rules.themes[page * 4].id;
                render();
            };
            const prev = roomButton("‹", () => turn(-1));
            const next = roomButton("›", () => turn(1));
            prev.setAttribute("aria-label", "上一页商品");
            next.setAttribute("aria-label", "下一页商品");
            prev.disabled = shopPage === 0;
            next.disabled = shopPage === last;
            const status = document.createElement("span");
            status.textContent = `${shopPage + 1}/${last + 1} 页`;
            switcher.append(prev, status, next);
            let origin;
            grid.ontouchstart = event => { origin = event.touches.length === 1 ? event.touches[0] : undefined; };
            grid.ontouchend = event => {
                if (!origin)
                    return;
                const dx = event.changedTouches[0].clientX - origin.clientX;
                const dy = event.changedTouches[0].clientY - origin.clientY;
                origin = undefined;
                if (Math.abs(dx) < 42 || Math.abs(dx) <= Math.abs(dy) * 1.4)
                    return;
                if (event.cancelable)
                    event.preventDefault();
                turn(dx < 0 ? 1 : -1);
            };
        }
        const theme = themeFor(shopSelection) ?? rules.themes[0];
        const locked = profile.peakFans < theme.unlock_fans;
        const detail = document.createElement("section");
        detail.className = "shop-odds lesson";
        const illustration = theme.id === rules.starter.id ? document.createElement("img") : packImage(theme.id);
        if (illustration) {
            illustration.className = "shop-odds-art";
            illustration.alt = "";
            if (theme.id === rules.starter.id)
                illustration.src = "./assets/ui/shop-odds.webp";
            else {
                illustration.dataset.pack = "";
                illustration.src = shopPackArt(theme.id);
            }
        }
        const title = document.createElement("h3");
        title.textContent = `${shopLabels[rules.themes.findIndex(entry => entry.id === theme.id)]}系列`;
        const oddsLabel = document.createElement("p");
        oddsLabel.className = "shop-odds-label";
        oddsLabel.textContent = theme.name + " · 每一次开启，都是新的心动";
        const rates = document.createElement("div");
        rates.className = "odds-rates";
        for (const [index, grade] of grades.entries()) {
            const rate = document.createElement("div");
            const amount = document.createElement("b");
            rate.className = "rarity";
            rate.dataset.rarity = grade;
            amount.textContent = `${(theme.bps[index] / 100).toFixed(2)}%`;
            rate.append(grade, amount);
            rates.append(rate);
        }
        const catalog = element("shop-series-catalog");
        const showCatalog = () => {
            if (catalog.open)
                return;
            element("shop-catalog-title").textContent = title.textContent + "图鉴";
            element("shop-catalog-rates").textContent = grades.map((grade, i) => `${grade} ${theme.bps[i] / 100}%`).join("　");
            const cards = element("shop-catalog-cards");
            cards.replaceChildren(...theme.cards.map(card => {
                const entry = document.createElement("figure");
                const art = cardImage(card, "shop-catalog-art");
                if (art)
                    entry.append(art);
                const label = document.createElement("figcaption");
                label.textContent = `${card.name} · ${card.rarity}`;
                entry.append(label);
                return entry;
            }));
            catalog.showModal();
            cards.scrollTop = 0;
        };
        const catalogLink = (label, style) => {
            const button = roomButton(label, showCatalog, style);
            button.setAttribute("aria-haspopup", "dialog");
            button.setAttribute("aria-controls", catalog.id);
            return button;
        };
        const oddsContent = document.createElement("div");
        oddsContent.className = "shop-odds-content";
        const heading = document.createElement("div");
        heading.className = "shop-detail-heading";
        heading.append(title, catalogLink("系列图鉴 ›", "shop-catalog-button"));
        const inset = document.createElement("div");
        inset.className = "shop-probability-inset";
        inset.append(catalogLink("概率详情　查看全部卡牌 ›", "shop-rates-link"), rates);
        oddsContent.append(heading, oddsLabel, inset);
        if (illustration)
            detail.append(illustration);
        detail.append(oddsContent);
        const purchase = document.createElement("form");
        purchase.className = "shop-purchase lesson";
        const quantity = document.createElement("input");
        quantity.type = "number";
        quantity.min = "1";
        quantity.step = "1";
        quantity.value = "1";
        quantity.setAttribute("aria-label", `${theme.name} 购买数量`);
        quantity.disabled = locked || busy;
        const capacity = remainingStockCapacity(profile.stock);
        const maxQuantity = Math.min(capacity, Math.floor(profile.wallet / theme.cost));
        const unavailable = (value) => {
            if (busy)
                return "购买处理中";
            if (locked)
                return `历史粉丝达到 ${theme.unlock_fans} 解锁 · 还差 ${theme.unlock_fans - profile.peakFans} 粉丝`;
            if (!Number.isSafeInteger(value) || value < 1)
                return "请输入正整数";
            if (value > capacity)
                return capacity ? `库存最多还能进货 ${capacity} 包` : "库存已达上限";
            const amount = value * theme.cost;
            if (!Number.isSafeInteger(amount))
                return "购买数量超出可支付范围";
            return amount > profile.wallet ? `还差 ${amount - profile.wallet} 金币` : "";
        };
        const step = (change) => {
            const value = quantity.valueAsNumber;
            quantity.value = String(Number.isSafeInteger(value) ? Math.max(1, Math.min(maxQuantity, value + change)) : 1);
            updateTotal();
        };
        const less = roomButton("−", () => step(-1));
        less.setAttribute("aria-label", "减少购买数量");
        const more = roomButton("+", () => step(1));
        more.setAttribute("aria-label", "增加购买数量");
        const max = roomButton("最大", () => { quantity.value = String(maxQuantity); updateTotal(); });
        max.disabled = locked || busy || maxQuantity < 1;
        const buy = document.createElement("button");
        buy.className = "primary shop-buy shop-buy-one";
        const buyTen = roomButton("购买 10 包", () => send({ type: "buy", revision: profile.revision, themeId: theme.id, quantity: 10 }));
        buyTen.className = "quiet shop-buy shop-buy-ten";
        buyTen.innerHTML = `<span>购买 10 包</span><small><i class="shop-coin" aria-hidden="true"></i>${theme.cost * 10}</small>`;
        const tenUnavailable = unavailable(10);
        buyTen.disabled = !!tenUnavailable;
        const cost = document.createElement("output");
        function updateTotal() {
            const value = quantity.valueAsNumber;
            const amount = value * theme.cost;
            const valid = Number.isSafeInteger(value) && value > 0 && Number.isSafeInteger(amount);
            buy.replaceChildren();
            const label = document.createElement("span");
            label.textContent = valid ? `购买 ${value} 包` : "购买";
            const price = document.createElement("small");
            price.textContent = valid ? `◉ ${amount}` : "—";
            buy.append(label, price);
            const blocked = unavailable(value);
            buy.disabled = !!blocked;
            less.disabled = locked || busy || !valid || value <= 1;
            more.disabled = locked || busy || maxQuantity < 2 || (valid && value >= maxQuantity);
            cost.value = blocked || `合计 ${amount} 金币${tenUnavailable ? ` · 10 包：${tenUnavailable}` : ""}`;
        }
        updateTotal();
        quantity.oninput = updateTotal;
        purchase.onsubmit = event => {
            event.preventDefault();
            if (!buy.disabled)
                send({ type: "buy", revision: profile.revision, themeId: theme.id, quantity: quantity.valueAsNumber });
        };
        const controls = document.createElement("div");
        controls.className = "shop-quantity";
        const quantityLabel = document.createElement("label");
        quantityLabel.textContent = `单价 ${theme.cost} 金币`;
        quantityLabel.htmlFor = "shop-quantity-input";
        quantity.id = "shop-quantity-input";
        controls.append(quantityLabel, less, quantity, more, max);
        purchase.append(controls, buy, buyTen, cost);
        const navigation = document.createElement("div");
        navigation.className = "shop-navigation";
        const previousThemes = roomButton("‹", () => tabs.scrollBy({ left: -tabs.clientWidth * .7, behavior: "smooth" }));
        previousThemes.setAttribute("aria-label", "查看前面的主题");
        const nextThemes = roomButton("›", () => tabs.scrollBy({ left: tabs.clientWidth * .7, behavior: "smooth" }));
        nextThemes.setAttribute("aria-label", "查看后面的主题");
        previousThemes.className = nextThemes.className = "shop-theme-arrow";
        const updateThemeArrows = () => {
            previousThemes.disabled = tabs.scrollLeft <= 1;
            nextThemes.disabled = tabs.scrollLeft + tabs.clientWidth >= tabs.scrollWidth - 1;
        };
        tabs.onscroll = updateThemeArrows;
        requestAnimationFrame(updateThemeArrows);
        navigation.append(previousThemes, tabs, nextThemes);
        const shelves = document.createElement("section");
        shelves.className = "shop-browser";
        shelves.append(grid);
        if (!shopFilter)
            shelves.append(switcher);
        list.replaceChildren(navigation, shelves, detail, purchase);
        const selectedTab = tabs.querySelector('[aria-pressed="true"]');
        if (selectedTab && shopFilter)
            tabs.scrollLeft = selectedTab.offsetLeft - tabs.clientWidth / 2;
    };
    render();
}
const coinIcon = "./assets/ui/summary-metric-coins-v2.webp";
const giftIcon = "./assets/ui/live-r7/reward-glasses.webp";
const fineIcon = "./assets/ui/live-orders/red-envelope.webp";
let candidateLiveId;
let selectedCandidate;
function candidateMetric(label, amount, icon, unit) {
    const line = document.createElement("span");
    line.className = "candidate-metric";
    const caption = document.createElement("span");
    caption.textContent = label;
    const value = document.createElement("strong");
    value.textContent = String(amount);
    const symbol = icon ? roomImage(icon, "", unit) : document.createElement("span");
    line.append(caption, symbol, value);
    return line;
}
function candidateCard(order, available) {
    const row = document.createElement("article");
    row.dataset.order = order.id;
    row.dataset.available = String(available);
    row.dataset.estimate = String(order.challenge?.without);
    const face = document.createElement("button");
    face.type = "button";
    face.className = "candidate-card";
    face.dataset.tier = String(order.challenge?.band ?? 0);
    const body = document.createElement("span");
    body.className = "candidate-face";
    const banner = document.createElement("span");
    banner.className = "candidate-banner";
    const cover = packImage(order.themeId, "candidate-cover");
    if (cover)
        banner.append(cover);
    const band = order.challenge?.band;
    if (band !== undefined) {
        const stars = document.createElement("span");
        stars.className = "candidate-stars";
        stars.setAttribute("aria-hidden", "true");
        for (let i = 0; i <= band; i++) {
            const star = document.createElement("span");
            star.className = "candidate-star";
            stars.append(star);
        }
        const description = document.createElement("span");
        description.className = "candidate-visually-hidden";
        description.textContent = `难度 ${band + 1} 星`;
        banner.append(description, stars);
    }
    const tick = document.createElement("span");
    tick.className = "candidate-tick";
    tick.textContent = "✓";
    tick.setAttribute("aria-hidden", "true");
    banner.append(tick);
    const pack = document.createElement("span");
    pack.className = "candidate-pack";
    const name = themeFor(order.themeId).name;
    pack.textContent = `${name.split("·").pop()} · 拆${order.quantity}包`;
    const goal = document.createElement("strong");
    goal.className = "candidate-goal";
    goal.textContent = goalLabel(order) || "完成订单并发货";
    const terms = document.createElement("span");
    terms.className = "candidate-terms";
    terms.append(order.selfOpen ? candidateMetric("卡牌", "归你") : candidateMetric("货款", order.payment, coinIcon, "金币"));
    if (order.challenge) {
        const odds = document.createElement("span");
        odds.className = "candidate-odds";
        const probability = order.challenge.without * 100;
        const percent = probability > 99 && probability < 100 ? ">99" : probability > 0 && probability < 1 ? "<1" : String(Math.round(probability));
        odds.textContent = `预计 ${percent}%`;
        odds.title = "不用券的估算成功率";
        banner.append(odds);
        const success = candidateMetric("成功送", `${order.challenge.glasses}墨镜`, giftIcon, "");
        const failure = candidateMetric("失败扣", `${order.challenge.fine}金币`, fineIcon, "");
        failure.classList.add("candidate-failure");
        terms.append(success, failure);
    }
    if (available < order.quantity) {
        const flag = document.createElement("span");
        flag.className = "candidate-stock-flag";
        flag.textContent = `需${order.quantity}包 · 余${available}包`;
        pack.replaceChildren(flag);
        pack.title = `${name}库存不足`;
        pack.setAttribute("aria-label", `${name}库存不足，${flag.textContent}`);
    }
    body.append(banner, pack, goal, terms);
    face.append(body);
    row.append(face);
    return row;
}
function showCandidateRisk(order, profile) {
    const dialog = element("candidate-risk-dialog");
    const body = element("candidate-risk-body");
    const stock = document.createElement("p");
    stock.textContent = `${themeFor(order.themeId).name} · 需拆 ${order.quantity} 包 · 可用 ${availableStock(profile, order.themeId)} 包`;
    body.replaceChildren(stock);
    const contract = order.challenge;
    if (contract) {
        const percent = (p) => `${(p * 100).toFixed(1)}%`;
        const heading = document.createElement("p");
        heading.textContent = goalLabel(order);
        const tools = contract.tools.map(tool => {
            const label = describeTeachingReward({ kind: "coupon", id: "", key: tool.key, rarity: tool.rarity }).replace(" ×1", "");
            return `${label} ${tool.expected.toFixed(2)} 张`;
        }).join("、");
        const range = contract.range ? `（${percent(contract.range[0])}–${percent(contract.range[1])}）` : "";
        const estimate = document.createElement("p");
        estimate.textContent = `最近一轮预估：不用券 ${percent(contract.without)} · 按策略 ${percent(contract.withTools)}${range} · ${tools || "预计不用券"}`;
        const balance = document.createElement("p");
        balance.textContent = `余额 ${profile.wallet} 金币 · 失败需付 ${contract.fine} 金币红包` +
            (profile.wallet + order.payment < contract.fine ? " · 届时付不起将强制下播、退回礼物并掉粉。" : "。");
        body.append(heading, estimate, balance);
        const art = challengeCardArt(order);
        if (art)
            body.append(art);
    }
    dialog.onclose = () => document.dispatchEvent(new Event("game:modalchange"));
    dialog.showModal();
    document.dispatchEvent(new Event("game:modalchange"));
}
function updateCandidateArrows(list, previous, next) {
    previous.disabled = list.scrollLeft < 2;
    next.disabled = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
}
function installCandidateScrolling(list, previous, next) {
    const behavior = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    previous.onclick = () => list.scrollBy({ left: -list.clientWidth, behavior: behavior() });
    next.onclick = () => list.scrollBy({ left: list.clientWidth, behavior: behavior() });
    list.onscroll = () => updateCandidateArrows(list, previous, next);
    if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(() => updateCandidateArrows(list, previous, next)).observe(list);
    }
    // Touch uses native scrolling and momentum. A mouse can drag the same row.
    let drag;
    list.ondragstart = event => event.preventDefault();
    list.onpointerdown = event => {
        if (event.pointerType === "mouse" && event.button === 0 && list.scrollWidth > list.clientWidth + 2) {
            drag = { pointerId: event.pointerId, startX: event.clientX, left: list.scrollLeft };
        }
    };
    list.onpointermove = event => {
        if (!drag || drag.pointerId !== event.pointerId || !(event.buttons & 1))
            return;
        const distance = event.clientX - drag.startX;
        if (!list.hasAttribute("data-dragging")) {
            if (Math.abs(distance) < 7)
                return;
            list.setPointerCapture(event.pointerId);
            list.setAttribute("data-dragging", "");
        }
        list.scrollLeft = drag.left - distance;
    };
    const finishDrag = (event) => {
        if (drag?.pointerId !== event.pointerId)
            return;
        drag = undefined;
        if (!list.hasAttribute("data-dragging"))
            return;
        const [first, second] = Array.from(list.children);
        const pitch = second && second.offsetLeft - first.offsetLeft;
        if (pitch)
            list.scrollTo({ left: Math.round(list.scrollLeft / pitch) * pitch, behavior: behavior() });
        list.removeAttribute("data-dragging");
    };
    list.onpointerup = list.onpointercancel = list.onlostpointercapture = finishDrag;
    list.onpointerleave = event => {
        if (!list.hasPointerCapture(event.pointerId))
            finishDrag(event);
    };
}
// The new accept button occupies the same hit area as Ship. Let the previous tap sequence end.
let shipping = false;
let releaseShipment = 0;
let syncCandidateAction;
export function showShipment() {
    shipping = true;
    window.clearTimeout(releaseShipment);
    // Start the interval on the first frame with the new controls, even after a slow save.
    requestAnimationFrame(() => {
        releaseShipment = window.setTimeout(() => {
            shipping = false;
            syncCandidateAction?.();
        }, 800);
    });
}
export function renderCandidates(profile, busy, send) {
    syncCandidateAction = undefined;
    const { live } = profile;
    const panel = element("candidate-panel");
    panel.hidden = !live || !!live.report;
    if (!live || live.report) {
        selectedCandidate = candidateLiveId = undefined;
        return;
    }
    const list = element("candidate-list");
    const sameLive = candidateLiveId === live.id;
    const left = sameLive ? list.scrollLeft : 0;
    const focused = document.activeElement?.closest("article[data-order]");
    const previousRows = Array.from(list.children);
    const oldIndex = previousRows.findIndex(row => row.dataset.order === selectedCandidate);
    const orders = [...live.candidates].sort((a, b) => (b.challenge?.band ?? 0) - (a.challenge?.band ?? 0));
    const kept = sameLive && orders.find(order => order.id === selectedCandidate);
    const firstAvailable = orders.find(order => availableStock(profile, order.themeId) >= order.quantity);
    const neighbor = sameLive && oldIndex >= 0 ? orders[Math.min(oldIndex, orders.length - 1)] : undefined;
    const selected = kept || (neighbor && availableStock(profile, neighbor.themeId) >= neighbor.quantity
        ? neighbor : firstAvailable || orders[0]);
    selectedCandidate = selected?.id;
    candidateLiveId = live.id;
    const count = element("candidate-count");
    if (count.textContent !== String(orders.length))
        count.textContent = String(orders.length);
    const message = element("candidate-message");
    const sealed = candidateRemovalSealed(live);
    message.textContent = sealed ? "最后一包已结算，请完成本单后再移除其他候选。" : live.task
        ? "当前任务完成后可接下一单。" : firstAvailable ? "" :
        totalAvailableMessage(profile, orders.length);
    message.hidden = !message.textContent;
    const accept = element("candidate-accept");
    const remove = element("candidate-remove");
    const risk = element("candidate-risk");
    const rows = orders.map(order => {
        const available = availableStock(profile, order.themeId);
        const row = previousRows.find(item => item.dataset.order === order.id);
        return row?.dataset.available === String(available) && row.dataset.estimate === String(order.challenge?.without) ? row : candidateCard(order, available);
    });
    function select(order) {
        selectedCandidate = order?.id;
        for (const row of rows)
            row.firstElementChild.setAttribute("aria-pressed", String(row.dataset.order === selectedCandidate));
        panel.querySelector(".candidate-actions").hidden = !order;
        risk.hidden = !order;
        if (!order)
            return;
        const enough = availableStock(profile, order.themeId) >= order.quantity;
        syncCandidateAction = () => {
            accept.textContent = shipping ? `已发货 +${live?.latestTask?.payment ?? 0}`
                : !enough ? "库存不足" : order.selfOpen ? "接挑战" : "接单";
            accept.disabled = shipping || busy || !!live?.task || !enough;
        };
        syncCandidateAction();
        // A press begun during the disabled interval must not become a delayed acceptance.
        let blockedPress = false;
        accept.onpointerdown = () => { blockedPress = accept.disabled; };
        accept.onclick = event => {
            if (!shipping && !accept.disabled && (!event.detail || !blockedPress))
                send({ type: "accept", revision: profile.revision, id: order.id });
        };
        remove.hidden = !firstAvailable;
        const fee = removalFee(order);
        remove.replaceChildren("移除", roomImage(coinIcon, "", "金币"), String(fee));
        const reason = orders.length <= 1 ? "至少保留一条挑战订单" : profile.wallet < fee ? `余额少 ${fee - profile.wallet} 金币` : "";
        remove.title = reason || `移除需发 ${fee} 金币红包`;
        remove.setAttribute("aria-label", `移除，${fee} 金币${reason ? `，${reason}` : ""}`);
        remove.disabled = busy || sealed || !!reason;
        remove.onclick = async () => {
            if (await confirmAction("移除挑战订单", `发 ${fee} 金币红包移除此单？移除不会补单。`, "发红包并移除")) {
                send({ type: "remove", revision: profile.revision, id: order.id, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
            }
        };
        risk.onclick = () => showCandidateRisk(order, profile);
    }
    for (const [index, row] of rows.entries()) {
        row.firstElementChild.onclick = () => select(orders[index]);
    }
    const changed = rows.length !== previousRows.length || rows.some((row, index) => row !== previousRows[index]);
    if (changed)
        list.replaceChildren(...rows);
    list.hidden = orders.length === 0;
    if (changed || !sameLive)
        list.scrollLeft = left;
    select(selected);
    const chosen = rows.find(row => row.dataset.order === selectedCandidate)?.firstElementChild;
    if (changed && focused && previousRows.includes(focused)) {
        const retained = rows.find(row => row.dataset.order === focused.dataset.order);
        const target = retained?.querySelector("button") ?? chosen;
        target?.focus({ preventScroll: true });
    }
    if (!kept && chosen && list.clientWidth)
        chosen.scrollIntoView({ block: "nearest", inline: "nearest" });
    const previous = element("candidate-prev");
    const next = element("candidate-next");
    previous.parentElement.hidden = orders.length <= 3;
    if (!list.onscroll)
        installCandidateScrolling(list, previous, next);
    updateCandidateArrows(list, previous, next);
}
function totalAvailableMessage(profile, count) {
    if (rules.themes.every(theme => profile.stock[theme.id] === 0))
        return "本场卡包已拆完，可从顶部下播。";
    return count ? "当前候选库存不足，可从顶部下播。" : "暂时没有挑战订单，可从顶部下播。";
}
