import { element } from "./dom.js";
/** Reuse the live panels themselves so actions, saved state and focus stay intact. */
export function installLiveDrawer(shell, onModalChange) {
    const dialog = document.createElement("dialog");
    dialog.id = "live-detail-dialog";
    dialog.className = "live-detail-dialog";
    dialog.setAttribute("aria-labelledby", "live-detail-title");
    const header = document.createElement("header");
    const title = document.createElement("h2");
    title.id = "live-detail-title";
    const close = document.createElement("button");
    close.type = "button";
    close.className = "quiet live-dialog-close";
    close.setAttribute("aria-label", "关闭弹窗");
    close.title = "关闭";
    close.textContent = "×";
    close.autofocus = true;
    close.onclick = () => dismiss();
    header.append(title, close);
    const content = document.createElement("div");
    content.className = "live-detail-content";
    const hint = document.createElement("p");
    hint.className = "live-dialog-dismiss-hint";
    hint.textContent = "点击弹窗外空白处也可关闭";
    dialog.append(header, content, hint);
    shell.append(dialog);
    let moved = [];
    let opener = null;
    // Only a press and release on the backdrop counts as dismissal. A drag out
    // of an item, or a click on transparent padding inside the panel, stays open.
    const outside = (event) => {
        const rect = dialog.getBoundingClientRect();
        return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom);
    };
    let backdropPointer;
    dialog.addEventListener("pointerdown", event => {
        backdropPointer = outside(event) ? event.pointerId : undefined;
    });
    dialog.addEventListener("pointerup", event => {
        if (backdropPointer === event.pointerId && outside(event))
            dismiss();
        backdropPointer = undefined;
    });
    dialog.addEventListener("pointercancel", () => { backdropPointer = undefined; });
    function restore() {
        for (const { panel, marker } of moved)
            marker.replaceWith(panel);
        moved = [];
        content.replaceChildren();
        document.querySelector('#live-interactions [aria-controls="live-activity"]')?.click();
    }
    dialog.addEventListener("close", () => {
        // A queued close from the previous opening must not empty a reopened drawer.
        if (!dialog.open) {
            restore();
            opener?.focus({ preventScroll: true });
            onModalChange();
        }
    });
    function dismiss() {
        if (dialog.open) {
            dialog.close();
            restore();
        }
    }
    function open(label, ids) {
        if (dialog.open)
            return;
        restore();
        opener = document.activeElement;
        dialog.dataset.view = ids.includes("live-stock-info") ? "stock" : ids.includes("live-item-info") ? "items" : "details";
        title.textContent = label;
        for (const id of ids) {
            const panel = element(id);
            if (panel.hidden)
                continue;
            const marker = document.createComment("live panel position");
            panel.before(marker);
            moved.push({ panel, marker });
            content.append(panel);
        }
        if (!moved.length) {
            const empty = document.createElement("p");
            empty.textContent = "当前没有可查看的内容。";
            content.append(empty);
        }
        dialog.showModal();
        content.scrollTop = 0;
        onModalChange();
    }
    const orders = () => {
        const interaction = document.getElementById("live-interactions");
        open("当前订单", ["lesson", "business-live", ...(interaction ? ["live-interactions"] : [])]);
        if (interaction)
            interaction.querySelector('[aria-controls="live-data"]')?.click();
    };
    const context = document.getElementById("live-order-context");
    if (context)
        context.onclick = orders;
    element("pack-outcome").onclick = orders;
    for (const id of ["lesson", "business-live"]) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "quiet live-order-details";
        button.textContent = "查看订单";
        button.onclick = orders;
        element(id).append(button);
    }
    const receiptButton = document.createElement("button");
    receiptButton.type = "button";
    receiptButton.className = "quiet live-receipt-details";
    const receiptHeading = document.createElement("span");
    receiptHeading.className = "live-receipt-heading";
    receiptHeading.textContent = "当前订单";
    const receiptTab = document.createElement("span");
    receiptTab.className = "live-receipt-tab";
    receiptTab.textContent = "订单完成";
    const receiptState = document.createElement("strong");
    receiptState.textContent = "已发货";
    const receiptArt = document.createElement("img");
    receiptArt.id = "live-receipt-art";
    receiptArt.alt = "";
    const receiptSummary = document.createElement("small");
    receiptSummary.id = "live-receipt-summary";
    const receiptAction = document.createElement("span");
    receiptAction.className = "live-receipt-action";
    receiptAction.textContent = "查看账单 ›";
    receiptButton.append(receiptHeading, receiptTab, receiptArt, receiptState, receiptSummary, receiptAction);
    receiptButton.onclick = orders;
    shell.querySelector(".live-panels").prepend(receiptButton);
    element("live-ledger").onclick = () => open("本场账单", ["live-ledger-info"]);
    const currencyInfo = () => {
        element("live-currency-coins").textContent = element("coins").textContent;
        element("live-currency-fans").textContent = element("fans").title || element("fans").textContent;
        open("金币与粉丝", ["live-currency-info"]);
    };
    for (const id of ["live-coin-info", "live-fan-info"]) {
        const button = document.getElementById(id);
        if (button)
            button.onclick = currencyInfo;
    }
    for (const id of ["live-inventory", "live-pack-details"]) {
        const button = document.getElementById(id);
        if (button)
            button.onclick = () => open("卡包库存", ["live-stock-info"]);
    }
    const gifts = document.getElementById("live-gifts");
    if (gifts)
        gifts.onclick = () => open("本场礼物", ["live-gift-info"]);
    element("live-items").onclick = () => open("道具与增益", ["live-item-info", "tools", "settlement"]);
    element("live-odds").onclick = () => {
        dismiss();
        element("show-odds").click();
    };
    return { dialog, close: dismiss };
}
