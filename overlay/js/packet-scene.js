// Match the receipt to the order that was on screen. A reload, sync, or
// repeated command must never present an earlier failure again.
export function packetOutcome(before, after) {
    const task = before?.task;
    const result = after?.challengeResult;
    const rows = after?.completedOrders;
    if (!task?.order.challenge || !after || before?.id !== after.id || after.task ||
        !result || result.success || !rows || rows[rows.length - 1]?.id !== task.order.id)
        return;
    const crowd = after.audience;
    return { ...result, online: crowd ? crowd.oldFans + crowd.visitors : 0 };
}
export async function showPacketScene(result, soft) {
    const paid = result.fine > 0;
    const quiet = soft || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dialog = document.createElement("dialog");
    dialog.id = "packet-scene";
    dialog.dataset.mode = paid ? "paid" : "short";
    dialog.setAttribute("aria-labelledby", "packet-title packet-amount");
    const add = (parent, cls, text = "") => {
        const item = document.createElement("div");
        item.className = "rp-" + cls;
        item.textContent = text;
        parent.append(item);
        return item;
    };
    const stage = add(dialog, "stage");
    const art = add(stage, "art");
    art.setAttribute("aria-hidden", "true");
    const halo = add(art, "halo");
    const ring = add(art, "ring");
    const body = add(art, "body");
    const left = add(body, "half left");
    const right = add(body, "half right");
    const title = add(stage, "title", "挑战失败");
    title.id = "packet-title";
    const amount = add(stage, "amount", paid ? "红包已发出" : "红包未发出");
    amount.id = "packet-amount";
    const label = paid ? `−${result.fine} 金币` : result.shortfall ? `还差 ${result.shortfall} 金币` : "余额不足";
    add(amount, "number", label);
    const details = add(stage, "details");
    if (!paid) {
        add(details, "refund", result.refundedMilli ? "退回礼物  " + result.refundedMilli / 1000 + " 金币" : "无待退礼物");
        add(details, "loss", result.lostFans ? "粉丝  −" + result.lostFans : "粉丝无变化");
        add(stage, "end", "余额不足 · 强制下播");
    }
    const skip = document.createElement("button");
    skip.type = "button";
    skip.textContent = "跳过";
    skip.onclick = () => dialog.close();
    stage.append(skip);
    if ((details.textContent?.length ?? 0) > 22 && !paid)
        details.classList.add("compact");
    document.body.append(dialog);
    const closed = new Promise(resolve => { dialog.onclose = () => resolve(); });
    const animations = [];
    const play = (el, delay, duration, frames, easing = "ease-out") => {
        const anim = el.animate(frames, { delay, duration, fill: "both", easing });
        animations.push(anim);
        return anim;
    };
    const enter = (el, delay) => play(el, delay, 350, [
        { opacity: 0, transform: "translateY(.8em) scale(.7)" },
        { opacity: 1, transform: "scale(1.07)", offset: .68 },
        { opacity: 1, transform: "none" },
    ]);
    const onVisibility = () => {
        for (const a of animations) {
            if (document.hidden && a.playState === "running")
                a.pause();
            if (!document.hidden && a.playState === "paused")
                a.play();
        }
    };
    try {
        dialog.showModal();
        const duration = paid ? 3000 : 3650;
        const clock = play(stage, 0, duration, [
            { opacity: 0 }, { opacity: 1, offset: .05 }, { opacity: 1, offset: .94 }, { opacity: 0 },
        ], "linear");
        if (!quiet) {
            enter(title, 0);
            enter(amount, 840);
            play(body, 90, 840, [
                { opacity: 0, transform: "translateY(40%) scale(.3) rotate(-26deg)" },
                { opacity: 1, transform: "scale(1.09) rotate(6deg)", offset: .47 },
                { transform: "scale(.94) rotate(-4deg)", offset: .71 },
                { transform: "scale(1.07)", offset: .9 }, { transform: "none" },
            ]);
            play(ring, 710, 660, [
                { opacity: 0, transform: "scale(.37)" }, { opacity: .9, offset: .2 },
                { opacity: 0, transform: "scale(1.65)" },
            ]);
            play(halo, 90, duration - 90, [
                { transform: "scale(.3) rotate(-20deg)" }, { transform: "scale(1.1) rotate(4deg)", offset: .3 },
                { transform: "scale(.9) rotate(40deg)" },
            ], "linear");
            if (paid) {
                // Coins converge from the balance before the envelopes fan out.
                const from = document.getElementById("coins").getBoundingClientRect();
                const to = art.getBoundingClientRect();
                const x = from.left + from.width / 2 - to.left;
                const y = from.top + from.height / 2 - to.top;
                const debit = add(art, "debit", "−" + result.fine);
                debit.style.left = x + "px";
                debit.style.top = y + "px";
                play(debit, 40, 980, [
                    { opacity: 0, transform: "scale(.5)" },
                    { opacity: 1, transform: "translateY(.8em) scale(1.12)", offset: .26 },
                    { opacity: 1, offset: .68 }, { opacity: 0, transform: "translateY(1.5em)" },
                ]);
                for (let i = 0; i < 6; i++) {
                    play(add(art, "coin"), 95 + i * 62, 455, [
                        { opacity: 0, transform: `translate(${x}px,${y}px) scale(.5)` },
                        { opacity: 1, transform: `translate(${x * .7 - 18}px,${y * .37}px) rotateY(160deg)`, offset: .54 },
                        { opacity: 0, transform: "rotateY(360deg) scale(.6)" },
                    ], "ease-in");
                }
                play(left, 845, 1510, [
                    { transform: "none" }, { transform: "scale(1.13)", offset: .13 },
                    { transform: "translateY(-4%) scale(.92)", offset: .48 }, { transform: "none" },
                ]);
                for (let i = 0; i < 10; i++) {
                    const side = i % 2 ? 1 : -1;
                    const y = [-17, -5, 10, -23, 7][i >> 1];
                    play(add(art, "mini"), 820 + i * 69, 875, [
                        { opacity: 0, transform: "scale(.22)" },
                        { opacity: 1, transform: `translate(${side * 21}em,${y - 6}em) rotate(${side * 25}deg)`, offset: .44 },
                        { opacity: 1, offset: .75 },
                        { opacity: 0, transform: `translate(${side * 43}em,${y}em) rotate(${side * 64}deg) scale(.48)` },
                    ]);
                }
            }
            else {
                for (const [part, sign] of [[left, -1], [right, 1]]) {
                    play(part, 690, 830, [
                        { transform: "none" }, { transform: "translateX(-4%)", offset: .09 },
                        { transform: "translateX(4%)", offset: .17 },
                        { transform: `translate(${sign * 23}%, -6%) rotate(${sign * 19}deg)`, offset: .55 },
                        { transform: `translate(${sign * 13}%, 5%) rotate(${sign * 12}deg)` },
                    ]);
                }
                play(body, 830, 660, [{ filter: "none" }, { filter: "saturate(.52) brightness(.83)" }]);
                enter(details.children[0], 1260);
                enter(details.children[1], 1690);
                enter(stage.querySelector(".rp-end"), 2120);
            }
            for (let i = 0; i < 14; i++) {
                const a = i * Math.PI / 7;
                const x = Math.cos(a) * (28 + i % 4 * 4);
                const y = Math.sin(a) * 25;
                play(add(art, paid ? "star" : "shard"), 800 + i % 3 * 52, 730 + i % 4 * 99, [
                    { opacity: 0, transform: "scale(.3)" },
                    { opacity: 1, transform: `translate(${x * .74}em,${y * .8}em) rotate(85deg)`, offset: .42 },
                    { opacity: 0, transform: `translate(${x}em,${y + 6}em) rotate(220deg) scale(.3)` },
                ]);
            }
        }
        if (paid && result.online) {
            // Transient reactions only. No additional comments, heat or gifts in the ledger.
            ["抢到了，谢谢主播！", "收到红包啦！", "下一单加油！"].slice(0, result.online).forEach((line, i) => {
                const bubble = add(details, "reply", line);
                if (!quiet)
                    enter(bubble, 1230 + i * 260);
            });
        }
        document.addEventListener("visibilitychange", onVisibility);
        onVisibility();
        await Promise.race([clock.finished, closed]);
    }
    finally {
        document.removeEventListener("visibilitychange", onVisibility);
        for (const a of animations)
            a.cancel();
        if (dialog.open)
            dialog.close();
        dialog.remove();
    }
}
