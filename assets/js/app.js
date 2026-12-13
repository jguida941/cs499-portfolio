(() => {
    const projectData = window.PROJECT_DATA && window.PROJECT_DATA.projects;
    if (!projectData) {
        return;
    }

    // Modal state
    let currentProject = null;
    let currentIndex = 0;
    let touchStartX = 0;
    let touchEndX = 0;
    let returnFocusTo = null;
    let previousBodyOverflow = "";
    let mediaRequest = 0;
    let mediaTimeout = null;

    // Create modal DOM structure
    const modal = createModal();
    document.body.appendChild(modal.overlay);

    // Process all project cards
    const cards = document.querySelectorAll("main article.card");
    cards.forEach((card) => {
        const link = card.querySelector("h2 a");
        if (!link) {
            return;
        }

        const repoInfo = parseRepoLink(link.getAttribute("href"));
        if (!repoInfo) {
            return;
        }

        const key = buildKey(repoInfo);
        const project = projectData[key];
        if (!project) {
            return;
        }

        // Update summary text
        const summary = card.querySelector("p");
        if (summary && isUsefulSummary(project.summary)) {
            summary.textContent = project.summary;
        }

        // Add gallery pill if media exists
        const mediaItems = project.media && project.media.items;
        // The build validates this contract; also refuse old external payloads at runtime.
        if (!mediaItems || !mediaItems.every(isBundledImage)) {
            return;
        }
        if (mediaItems && mediaItems.length > 0) {
            const pill = document.createElement("button");
            pill.className = "gallery-pill";
            pill.type = "button";
            pill.textContent = `Gallery (${mediaItems.length})`;
            pill.setAttribute("aria-label", `Open gallery with ${mediaItems.length} images`);
            pill.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                openModal(key, 0, pill);
            });

            // Find badge container or create one
            let badgeContainer = card.querySelector(".flex.flex-wrap.gap-2");
            if (badgeContainer) {
                badgeContainer.appendChild(pill);
            } else {
                const cardContent = card.querySelector(".p-6") || card;
                cardContent.appendChild(pill);
            }
        }
    });

    function isBundledImage(item) {
        return item && item.type === "image" &&
            /^\.\.\/assets\/images\/[A-Za-z0-9_/-]+\.png$/.test(item.url) &&
            typeof item.alt === "string" && item.alt.trim().length > 0 &&
            Number.isInteger(item.width) && item.width > 0 &&
            Number.isInteger(item.height) && item.height > 0;
    }

    function createModal() {
        const overlay = document.createElement("dialog");
        overlay.className = "modal-overlay";
        overlay.setAttribute("aria-label", "Image gallery");

        overlay.innerHTML = `
            <div class="modal-content">
                <button type="button" class="modal-close" aria-label="Close gallery" autofocus>&times;</button>
                <button type="button" class="modal-nav modal-prev" aria-label="Previous image">&#10094;</button>
                <div class="modal-media-container">
                    <div class="modal-media"></div>
                </div>
                <button type="button" class="modal-nav modal-next" aria-label="Next image">&#10095;</button>
                <div class="modal-footer">
                    <p class="modal-caption"></p>
                    <p class="modal-counter" aria-live="polite" aria-atomic="true"></p>
                </div>
            </div>
        `;

        // Event listeners
        overlay.querySelector(".modal-close").addEventListener("click", closeModal);
        overlay.querySelector(".modal-prev").addEventListener("click", prevItem);
        overlay.querySelector(".modal-next").addEventListener("click", nextItem);
        overlay.addEventListener("cancel", (e) => {
            e.preventDefault();
            closeModal();
        });
        overlay.addEventListener("close", finishClose);
        overlay.addEventListener("keydown", handleKeydown);
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) {
                closeModal();
            }
        });

        // Touch support
        const mediaContainer = overlay.querySelector(".modal-media-container");
        mediaContainer.addEventListener("touchstart", (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });

        mediaContainer.addEventListener("touchend", (e) => {
            touchEndX = e.changedTouches[0].screenX;
            handleSwipe();
        }, { passive: true });

        return {
            overlay,
            media: overlay.querySelector(".modal-media"),
            caption: overlay.querySelector(".modal-caption"),
            counter: overlay.querySelector(".modal-counter"),
            closeBtn: overlay.querySelector(".modal-close"),
            prevBtn: overlay.querySelector(".modal-prev"),
            nextBtn: overlay.querySelector(".modal-next"),
        };
    }

    function openModal(projectKey, index, opener) {
        const project = projectData[projectKey];
        if (!project || !project.media || !project.media.items?.length || modal.overlay.open) {
            return;
        }

        returnFocusTo = opener || document.activeElement;
        previousBodyOverflow = document.body.style.overflow;
        currentProject = project;
        currentIndex = index;

        renderCurrentItem();
        updateNavButtons();

        modal.overlay.showModal();
        document.body.style.overflow = "hidden";
        modal.closeBtn.focus({ preventScroll: true });
    }

    function closeModal() {
        if (modal.overlay.open) {
            modal.overlay.close();
        }
    }

    function finishClose() {
        document.body.style.overflow = previousBodyOverflow;
        currentProject = null;

        // Clear media to stop any videos
        clearMedia();

        if (returnFocusTo?.isConnected) {
            returnFocusTo.focus({ preventScroll: true });
        }
        returnFocusTo = null;
    }

    function clearMedia() {
        mediaRequest += 1;
        window.clearTimeout(mediaTimeout);
        mediaTimeout = null;
        modal.media.removeAttribute("aria-busy");
        const video = modal.media.querySelector("video");
        if (video) {
            video.pause();
            video.removeAttribute("src");
            video.load();
        }
        modal.media.replaceChildren();
    }

    function renderCurrentItem() {
        if (!currentProject) return;

        const items = currentProject.media.items;
        const item = items[currentIndex];
        if (!item) return;

        clearMedia();
        modal.caption.textContent = item.caption || "";
        modal.counter.textContent = `${currentIndex + 1} / ${items.length}`;

        const request = mediaRequest;
        const status = document.createElement("p");
        status.className = "minor";
        status.setAttribute("role", "status");
        status.textContent = "Loading screenshot…";
        modal.media.setAttribute("aria-busy", "true");
        modal.media.appendChild(status);

        const fail = () => {
            if (request !== mediaRequest) return;
            mediaRequest += 1;
            window.clearTimeout(mediaTimeout);
            mediaTimeout = null;
            modal.media.setAttribute("aria-busy", "false");
            const message = document.createElement("p");
            message.className = "minor";
            message.setAttribute("role", "status");
            message.textContent = "This screenshot could not be loaded. You can retry or continue reading the project.";
            const retry = document.createElement("button");
            retry.type = "button";
            retry.className = "button";
            retry.textContent = "Retry image";
            retry.addEventListener("click", () => {
                // A removed retry button must not leave keyboard focus behind.
                const hadFocus = document.activeElement === retry;
                renderCurrentItem();
                if (hadFocus) modal.closeBtn.focus({ preventScroll: true });
            });
            modal.media.replaceChildren(message, retry);
        };

        if (!isBundledImage(item)) {
            fail();
            return;
        }
        const img = document.createElement("img");
        img.className = "modal-media-element";
        img.alt = item.alt;
        img.width = item.width;
        img.height = item.height;
        img.loading = "eager";
        img.decoding = "async";
        img.style.display = "none";
        img.addEventListener("load", () => {
            if (request !== mediaRequest || !img.isConnected) return;
            window.clearTimeout(mediaTimeout);
            mediaTimeout = null;
            status.remove();
            img.style.removeProperty("display");
            modal.media.setAttribute("aria-busy", "false");
        }, { once: true });
        img.addEventListener("error", fail, { once: true });
        modal.media.appendChild(img);
        mediaTimeout = window.setTimeout(fail, 12000);
        img.src = item.url;
    }

    function updateNavButtons() {
        if (!currentProject) return;

        const items = currentProject.media.items;
        modal.prevBtn.style.display = currentIndex > 0 ? "" : "none";
        modal.nextBtn.style.display = currentIndex < items.length - 1 ? "" : "none";

        // Keep focus in the gallery when the active arrow disappears at an endpoint.
        const active = document.activeElement;
        if ((active === modal.prevBtn || active === modal.nextBtn) && active.style.display === "none") {
            const nextFocus = modal.prevBtn.style.display !== "none" ? modal.prevBtn
                : modal.nextBtn.style.display !== "none" ? modal.nextBtn : modal.closeBtn;
            nextFocus.focus({ preventScroll: true });
        }
    }

    function nextItem() {
        if (!currentProject) return;
        const items = currentProject.media.items;
        if (currentIndex < items.length - 1) {
            currentIndex++;
            renderCurrentItem();
            updateNavButtons();
        }
    }

    function prevItem() {
        if (!currentProject) return;
        if (currentIndex > 0) {
            currentIndex--;
            renderCurrentItem();
            updateNavButtons();
        }
    }

    function handleKeydown(e) {
        if (!modal.overlay.open || e.altKey || e.ctrlKey || e.metaKey) return;
        // Preserve native media controls, including arrow-key seeking and volume.
        if (e.target.closest("video, input, textarea, select, [contenteditable='true']")) return;
        switch (e.key) {
            case "ArrowLeft":
                e.preventDefault();
                prevItem();
                break;
            case "ArrowRight":
                e.preventDefault();
                nextItem();
                break;
        }
    }

    function handleSwipe() {
        const swipeThreshold = 50;
        const diff = touchStartX - touchEndX;

        if (Math.abs(diff) > swipeThreshold) {
            if (diff > 0) {
                nextItem();
            } else {
                prevItem();
            }
        }
    }

    function parseRepoLink(href) {
        if (!href) {
            return null;
        }
        let url;
        try {
            url = new URL(href);
        } catch (error) {
            return null;
        }
        const parts = url.pathname.split("/").filter(Boolean);
        if (parts.length < 2) {
            return null;
        }
        const owner = parts[0];
        const repo = parts[1];
        let subpath = "";
        if (parts[2] === "tree" && parts.length > 4) {
            subpath = parts.slice(4).join("/");
        }
        return { owner, repo, subpath };
    }

    function buildKey(info) {
        if (info.subpath) {
            return `${info.owner}/${info.repo}::${info.subpath}`;
        }
        return `${info.owner}/${info.repo}`;
    }

    function isUsefulSummary(text) {
        if (!text) {
            return false;
        }
        const trimmed = text.trim();
        if (trimmed.length < 30) {
            return false;
        }
        if (trimmed.includes("====") || trimmed.includes("----")) {
            return false;
        }
        if (/^#/.test(trimmed)) {
            return false;
        }
        return true;
    }
})();

