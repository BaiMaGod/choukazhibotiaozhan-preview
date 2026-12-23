import { element } from "./dom.js";
const intensity = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };
const particleLimit = 36;
const center = (node) => {
    const rect = node.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};
// Keep arbitrary precision heat as a string. The full amount stays in the ledger.
export function rewardNumber(digits, limit = 5) {
    if (digits.length <= limit)
        return digits;
    if (digits.length > 12)
        return digits[0] + "." + digits.slice(1, 3) + "e" + (digits.length - 1);
    const unit = digits.length > 8 ? 8 : 4;
    const split = digits.length - unit;
    return digits.slice(0, split) + (digits[split] === "0" ? "" : "." + digits[split]) + (unit === 8 ? "亿" : "万");
}
export function createLiveRewardEffects(shell) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const quiet = () => reduced.matches || shell.classList.contains("soft-light");
    const layer = document.createElement("div");
    layer.className = "live-reward-fx";
    layer.setAttribute("aria-hidden", "true");
    document.body.append(layer);
    // Own only our animations. No timeline here is awaited by the game, and a
    // cancelled gift never advances the queue of the next live session.
    const fade = [{ opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .9 }, { opacity: 0 }];
    const active = new Map();
    let paused = false;
    function play(group, node, frames, duration, delay = 0, remove = false, done) {
        const anim = node.animate(frames, { duration, delay, fill: "backwards" });
        active.set(anim, { group, decoration: frames !== fade });
        if (paused || document.hidden)
            anim.pause();
        const clean = () => {
            active.delete(anim);
            if (remove)
                node.remove();
        };
        void anim.finished.then(() => { clean(); done?.(); }, clean);
    }
    function cancel(group, decorationsOnly = false) {
        for (const [anim, item] of active) {
            if ((!group || item.group === group) && (!decorationsOnly || item.decoration)) {
                anim.cancel();
                active.delete(anim);
            }
        }
    }
    function setPaused(value) {
        paused = value;
        for (const anim of active.keys()) {
            if (value && anim.playState === "running")
                anim.pause();
            else if (!value && anim.playState === "paused")
                anim.play();
        }
    }
    function sprite(name, origin) {
        const node = document.createElement("i");
        node.className = name;
        node.style.left = origin.x + "px";
        node.style.top = origin.y + "px";
        layer.append(node);
        return node;
    }
    function pulse(group, node, delay) {
        play(group, node, [
            { transform: "scale(1)" },
            { transform: "scale(1.12)", filter: "brightness(1.65)", offset: .26 },
            { transform: "scale(.98)", offset: .7 },
            { transform: "scale(1)" },
        ], 360, delay);
    }
    function sparks(group, origin, count, delay) {
        for (let i = 0; i < count && layer.childElementCount < particleLimit; i++) {
            const angle = Math.PI * (i * 2 / count + .13);
            const r = 5 + (i * 7 % 6);
            const dx = Math.cos(angle) * r, dy = Math.sin(angle) * r * .72;
            play(group, sprite("reward-mote", origin), [
                { opacity: 0, transform: "scale(.2)" },
                { opacity: 1, transform: `translate(${dx * .5}em,${dy * .5}em) scale(${i % 2 ? 1 : 1.55})`, offset: .35 },
                { opacity: 0, transform: `translate(${dx}em,${dy}em) rotate(100deg) scale(.15)` },
            ], 420 + i % 3 * 80, delay + i % 3 * 28, true);
        }
    }
    // A flame and its trail share a curved route around the host's face.
    // Sample once at launch, then let the compositor handle every frame.
    function fly(group, from, target, bend, delay, duration, count) {
        const to = center(target);
        for (let i = 0; i < count && layer.childElementCount < particleLimit; i++) {
            const frames = Array.from({ length: 17 }, (_, j) => {
                const t = j / 16;
                const left = group === "card" && bend < 0;
                const x = (to.x - from.x) * (left ? t ** 3 : t) + bend * Math.sin(Math.PI * t);
                const y = (to.y - from.y) * (left ? 1 - (1 - t) ** 2 : t * (.65 + .35 * t));
                const scale = (i ? 1.55 - .18 * i : 1.1) * (1 - .58 * t);
                return { opacity: j === 0 || j === 16 ? 0 : 1, transform: `translate(${x}px,${y}px) scale(${scale}) rotate(${(t - .5) * 44}deg)` };
            });
            const name = i ? "reward-mote" : "reward-flight reward-" + group;
            play(group, sprite(name, from), frames, duration, delay + 24 * i, true);
        }
        pulse(group, target, delay + duration - 65);
    }
    function flip(actor, rarity, value, remaining, slot) {
        if (reduced.matches || remaining < 120)
            return;
        // Ordinary cards never stop in the orbit. Launch just as they touch
        // the rail, so a score can't be mistaken for the next card's score.
        const hero = actor.hasAttribute("data-hero");
        const card = (hero ? actor : slot).getBoundingClientRect();
        const box = shell.getBoundingClientRect();
        const level = intensity[rarity];
        const rare = level >= 2;
        const point = {
            x: card.left + card.width / 2,
            y: card.top - box.width * .012,
        };
        const call = sprite("heat-call", point);
        call.dataset.grade = rarity;
        const amount = document.createElement("b");
        amount.textContent = "+" + value;
        call.append(hero ? "基础热度" : "", amount);
        const duration = hero ? Math.min(remaining - 150, 1580) : 565;
        const delay = hero ? 0 : Math.max(0, remaining - 75);
        play("card", call, quiet() ? fade : [
            { transform: "translateY(.4em) scale(.4) rotate(-13deg)", opacity: 0 },
            { transform: "translateY(-.18em) scale(1.14) rotate(-5deg)", opacity: 1, offset: .18 },
            { transform: "translateY(-.1em) scale(1) rotate(-5deg)", opacity: 1, offset: .32 },
            { transform: "translateY(-.31em) scale(1) rotate(-5deg)", opacity: 1, offset: .76 },
            { transform: "translateY(-1em) scale(.87) rotate(-5deg)", opacity: 0 },
        ], Math.max(260, duration), delay, true);
        if (quiet())
            return;
        const spark = { x: point.x, y: point.y - box.width * .05 };
        sparks("card", spark, 3 + level, delay + 10);
        const travel = rare ? 575 : 465;
        const bend = point.x < box.left + box.width * .4 ? -.062 * box.width
            : Math.min(box.width * .31, (box.right - point.x) * .62);
        fly("card", spark, element("live-heat").parentElement, bend, hero ? Math.max(120, remaining - travel - 70) : delay + 180, travel, 3 + level);
    }
    function settle(outcome) {
        cancel("pack");
        const strip = document.createElement("div");
        strip.className = "live-reward";
        strip.setAttribute("role", "status");
        const add = (kind, label, amount, target) => {
            if (amount === "0")
                return;
            const stat = document.createElement("span");
            stat.className = "reward-stat";
            stat.dataset.kind = kind;
            const value = document.createElement("b");
            value.textContent = "+" + rewardNumber(amount);
            stat.setAttribute("aria-label", `${label} +${amount}`);
            stat.append(label, value);
            strip.append(stat);
            if (quiet())
                return;
            const delay = 65 + 110 * (strip.childElementCount - 1);
            play("pack", stat, [
                { transform: "translateY(.8em) scale(.6)", opacity: 0 },
                { transform: "translateY(-.14em) scale(1.12)", opacity: 1, offset: .48 },
                { transform: "none", opacity: 1 },
            ], 340, delay);
            pulse("pack", target, delay + 170);
        };
        add("heat", "本包热度", outcome.heatExact ?? String(outcome.heat), element("live-heat").parentElement);
        add("audience", "进场", String(outcome.arrivals ?? 0), element("live-audience").parentElement);
        add("fans", "关注", String(outcome.newFans), element("profile-fans"));
        if (!strip.childElementCount)
            return;
        if ((strip.textContent?.length ?? 0) > 22)
            strip.classList.add("compact");
        element("pack-table").append(strip);
        // Release the scaling layer early so the text stays crisp during the hold.
        play("pack", strip, fade, 2590, 0, true);
        if (quiet())
            return;
        play("pack", strip, [
            { transform: "scaleX(.36) scaleY(.5)" },
            { transform: "scaleX(1.04)", offset: .65 },
            { transform: "none" },
        ], 295);
        const box = shell.getBoundingClientRect();
        const origin = center(strip);
        sparks("pack", { x: origin.x - box.width * .31, y: origin.y }, 4, 125);
        sparks("pack", { x: origin.x + box.width * .31, y: origin.y }, 4, 150);
        if (outcome.arrivals) {
            const meter = element("live-audience").parentElement;
            const ring = document.createElement("i");
            ring.className = "audience-ripple";
            meter.append(ring);
            play("pack", ring, [
                { transform: "scale(.94)", opacity: 0 },
                { transform: "scale(1.04,1.08)", opacity: 1, offset: .21 },
                { transform: "scale(1.28,1.9)", opacity: 0 },
            ], 620, 295, true);
            sparks("pack", center(meter), 4, 335);
        }
        if (outcome.newFans)
            hearts("pack", 4);
    }
    function hearts(group, count) {
        const box = shell.getBoundingClientRect();
        for (let i = 0; i < count && layer.childElementCount < particleLimit; i++) {
            const width = box.width;
            const heart = sprite("reward-mote reward-heart", {
                x: box.right - width * (.045 + (i * 3 % 5) * .011),
                y: box.top + box.height * (.362 - (i % 3) * .012),
            });
            const sign = i % 2 ? 1 : -1;
            const size = .62 + (i * 7 % 5) * .14;
            const rise = box.height * (.14 + .024 * (i % 4));
            play(group, heart, [
                { transform: "scale(.2)", opacity: 0 },
                { transform: `translate(${-sign * .64}em, -1em) scale(${size}) rotate(${sign * 14}deg)`, opacity: 1, offset: .19 },
                { transform: `translate(${sign * .35}em,${-rise * .58}px) scale(${size}) rotate(${-sign * 9}deg)`, opacity: .98, offset: .58 },
                { transform: `translate(-.6em,${-rise}px) scale(.44)`, opacity: 0 },
            ], 1160 + i % 3 * 150, (group === "pack" ? 220 : 450) + 143 * i, true);
        }
    }
    function spotlight(castle) {
        const prop = document.createElement("i");
        prop.className = castle ? "gift-spotlight castle" : "gift-spotlight rocket";
        prop.setAttribute("aria-hidden", "true");
        element("live-hud").after(prop);
        const point = center(prop);
        play("gift", prop, castle ? [
            { transform: "translateY(32%) scale(.12)", opacity: 0 },
            { transform: "translateY(-5%) scale(1.1)", opacity: 1, offset: .22 },
            { transform: "scale(1)", opacity: 1, offset: .36 },
            { transform: "translateY(-6%)", opacity: 1, offset: .78 },
            { transform: "translateY(-21%) scale(.65)", opacity: 0 },
        ] : [
            { transform: "translate(-54%,73%) scale(.25)", opacity: 0 },
            { transform: "translate(-2%,7%) rotate(-7deg)", opacity: 1, offset: .23 },
            { transform: "translate(2%,-3%) rotate(-14deg)", opacity: 1, offset: .64 },
            { transform: "translate(12%,-12%) rotate(3deg)", opacity: 1, offset: .76 },
            { transform: "translate(73%,-88%) scale(.32)", opacity: 0 },
        ], 1790, 290, true);
        sparks("gift", point, 6, 585);
    }
    function gift(banner, event, next) {
        cancel("gift");
        const special = event.face >= 50;
        const art = element("gift-banner-art");
        const from = center(art);
        const duration = special ? 2750 : 2320;
        play("gift", banner, fade, duration, 90, false, next);
        if (quiet())
            return;
        play("gift", banner, [
            { transform: "translateX(-60%) scale(.82)" },
            { transform: "translateX(4%) scale(1.035)", offset: .65 },
            { transform: "none" },
        ], 340, 90);
        play("gift", art, [
            { transform: "rotate(-22deg) scale(.25)" },
            { transform: "rotate(9deg) scale(1.24)", offset: .32 },
            { transform: "rotate(-5deg) scale(.97)", offset: .66 },
            { transform: "none" },
        ], 545, 170);
        play("gift", element("gift-banner-count"), [
            { opacity: 0, transform: "scale(.26) rotate(13deg)" },
            { opacity: 1, transform: "scale(1.29) rotate(-9deg)", offset: .43 },
            { opacity: 1, transform: "none" },
        ], 365, 310);
        sparks("gift", from, 4, 275);
        fly("gift", from, element("live-gift-count"), -from.y * .09, 560, 530, 4);
        if (special)
            spotlight(event.face === 500);
        else
            hearts("gift", Math.min(6, 3 + event.count));
    }
    function soften() { cancel(undefined, true); }
    reduced.addEventListener("change", () => { if (reduced.matches)
        soften(); });
    window.addEventListener("resize", soften);
    return { flip, settle, gift, setPaused, soften, skipFlip: () => cancel("card"),
        clearGift: () => cancel("gift"), clearPack: () => cancel("pack"), clear: () => cancel() };
}
