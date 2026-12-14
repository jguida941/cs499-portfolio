// Hover uses a single-pass image. Only explicit playback requests a video decoder.
(() => {
    const clips = document.querySelectorAll(".has-recording");
    if (!clips.length) return;
    const videoSupported = Boolean(document.createElement("video").canPlayType("video/webm"));

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const cards = new Map();
    let pointer;
    const player = document.createElement("dialog");
    player.className = "clip-dialog";
    player.setAttribute("aria-labelledby", "clip-title");
    player.innerHTML = '<header><h2 id="clip-title"></h2><button type="button" class="button" autofocus>Close</button></header><p id="clip-caption"></p>';
    player.querySelector("button").onclick = () => player.close();
    document.body.append(player);

    let active;
    let pending;
    function cancelHover() {
        clearTimeout(pending);
        pending = null;
    }
    function stop() {
        cancelHover();
        active?.dispose();
        active = null;
    }
    const visibility = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (active?.box === entry.target && !entry.isIntersecting && !player.open) stop();
        }
    });
    const automatic = () => !reduced.matches && !navigator.connection?.saveData;
    // A mouse or trackpad supplies the target. Scrolling a card into view alone
    // never chooses it. Recheck the hit after scrolling settles under the pointer.
    function schedule() {
        if (!pointer || pending || active || !automatic() || document.hidden) return;
        pending = setTimeout(() => {
            pending = null;
            if (!pointer || active || !automatic() || document.hidden || document.querySelector("dialog[open]")) return;
            const card = document.elementFromPoint(pointer.x, pointer.y)?.closest(".project-card");
            cards.get(card)?.();
        }, 250);
    }
    function forgetPointer() {
        pointer = null;
        cancelHover();
        if (active?.auto) stop();
    }
    function point(event) {
        if (event.pointerType !== "mouse") return forgetPointer();
        pointer = {x: event.clientX, y: event.clientY};
        if (cards.has(event.target.closest(".project-card"))) schedule();
    }
    document.addEventListener("pointerover", point);
    document.addEventListener("pointermove", point);
    // A trackpad may scroll before Safari sends its first mouse movement.
    document.addEventListener("wheel", event => {
        if (event.ctrlKey || !matchMedia("(any-hover: hover)").matches) return;
        pointer = {x: event.clientX, y: event.clientY};
        cancelHover();
        schedule();
    }, {passive: true});
    document.addEventListener("pointerleave", forgetPointer);
    document.addEventListener("pointercancel", forgetPointer);
    document.addEventListener("scroll", () => {
        cancelHover();
        schedule();
    }, {passive: true});
    document.addEventListener("keydown", () => {
        pointer = null;
        cancelHover();
    });
    window.addEventListener("blur", forgetPointer);
    const hint = document.querySelector(".preview-help");
    function updateHint() {
        hint.hidden = !automatic() || !matchMedia("(any-hover: hover)").matches;
    }
    updateHint();
    reduced.addEventListener("change", () => {
        updateHint();
        cancelHover();
        if (active?.auto) stop();
    });
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden) return;
        if (player.open) player.querySelector("video")?.pause();
        else stop();
    });
    window.addEventListener("pagehide", stop);
    window.addEventListener("hashchange", stop);
    window.addEventListener("popstate", stop);
    document.querySelector(".project-filter").addEventListener("change", stop);
    document.querySelector(".demo-filter").addEventListener("click", stop);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && !player.open) stop();
    });
    player.addEventListener("close", () => {
        if (!player.open && active?.expanded) stop();
    });

    clips.forEach(box => {
        const screen = box.querySelector(".preview-screen");
        const card = box.closest(".project-card");
        const name = card.querySelector("h2").textContent;
        const label = box.querySelector(".clip-label");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "clip-toggle";
        button.setAttribute("aria-describedby", screen.getAttribute("aria-describedby"));
        label.replaceWith(button);
        function status(text) {
            button.textContent = text;
            button.setAttribute("aria-label", text + " · " + name);
        }
        status("Play demo");
        if (videoSupported) screen.setAttribute("aria-haspopup", "dialog");
        visibility.observe(box);
        let attempted = false;
        // Starting an animated image requires no permission to autoplay video.
        // Leave the original screenshot in place until the first frame is ready.
        function preview() {
            attempted = true;
            const image = new Image();
            image.className = "hover-preview";
            image.alt = "";
            let end;
            const session = {
                box, auto: true,
                dispose() {
                    clearTimeout(end);
                    image.onload = image.onerror = null;
                    image.remove();
                    box.classList.remove("is-playing", "has-player");
                    box.style.removeProperty("--clip-duration");
                    status("Play demo");
                }
            };
            active = session;
            image.onload = () => {
                if (active !== session) return;
                const duration = Number(screen.dataset.seconds);
                box.style.setProperty("--clip-duration", duration + "s");
                box.classList.add("is-playing", "has-player");
                status("Stop demo");
                end = setTimeout(() => { if (active === session) stop(); }, duration * 1000);
            };
            image.onerror = () => { if (active === session) stop(); };
            screen.append(image);
            image.src = screen.dataset.hoverSrc;
        }
        function start(mode) {
            stop();
            attempted = true;
            const video = document.createElement("video");
            const expanded = mode === "expand";
            const session = {
                box, expanded, auto: false,
                dispose() {
                    if (expanded && player.open) player.close();
                    box.classList.remove("is-playing", "has-player");
                    box.style.removeProperty("--played");
                    video.pause();
                    video.remove();
                    video.removeAttribute("src");
                    video.load();
                    status("Play demo");
                }
            };
            active = session;
            video.muted = true;
            video.playsInline = true;
            video.controls = expanded;
            if (expanded) {
                player.querySelector("h2").textContent = name + " · Recorded demo";
                player.querySelector("p").textContent = box.querySelector(".clip-description").textContent;
                video.setAttribute("aria-describedby", "clip-caption");
                player.append(video);
                player.showModal();
            } else {
                video.setAttribute("aria-hidden", "true");
                screen.append(video);
                status("Stop demo");
                box.classList.add("has-player");
                video.onplaying = () => {
                    if (active === session) box.classList.add("is-playing");
                };
                video.ontimeupdate = () => {
                    if (active === session && video.duration) box.style.setProperty("--played", video.currentTime / video.duration);
                };
                video.onended = () => { if (active === session) stop(); };
            }
            function failed() {
                if (active !== session) return;
                stop();
                status("Retry demo");
                button.focus({preventScroll: true});
            }
            video.onerror = failed;
            video.src = screen.href;
            video.play().catch(failed);
        }

        cards.set(card, () => {
            if (!attempted) preview();
        });
        card.addEventListener("pointerleave", () => {
            cancelHover();
            attempted = false;
            if (active?.box === box && active.auto) stop();
        });
        button.onclick = () => {
            if (active?.box === box) stop();
            else if (videoSupported) start("inline");
            else location.assign(screen.href);
        };
        screen.addEventListener("click", event => {
            if (!videoSupported || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || event.button !== 0) return;
            event.preventDefault();
            start("expand");
        });
    });
    document.querySelectorAll("[data-project-gallery]").forEach(link => link.addEventListener("click", stop));
})();
