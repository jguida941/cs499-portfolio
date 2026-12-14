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

    // Static HTML is the content authority. Enhance only filtering and images.
    const cards = Array.from(document.querySelectorAll("[data-project-key]"));
    const category = document.getElementById("project-category");
    const count = document.getElementById("project-count");
    const filters = document.querySelector(".project-filter");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const demos = filters.querySelector(".demo-filter");
    const empty = document.querySelector(".empty-filter");

    function filterProjects(animate = false) {
        const selected = category.value;
        const onlyDemos = demos.getAttribute("aria-pressed") === "true";
        let shown = 0;
        let recorded = 0;
        cards.forEach((card) => {
            const inArea = window.GalleryFilter.matches(card.dataset.category, selected);
            const hasDemo = Boolean(card.querySelector(".has-recording"));
            if (inArea && hasDemo) recorded++;
            const visible = inArea && (!onlyDemos || hasDemo);
            card.hidden = !visible;
            if (!visible) return;
            shown += 1;
            // A brief change cue, never a prerequisite for seeing the content.
            if (animate && !reducedMotion.matches && card.getBoundingClientRect().top < window.innerHeight) {
                card.animate?.([{ opacity: 0.55, transform: "translateY(4px)" },
                    { opacity: 1, transform: "translateY(0)" }], { duration: 150, easing: "ease-out" });
            }
        });
        demos.querySelector("span").textContent = recorded;
        empty.hidden = shown !== 0;
        const label = category.selectedOptions[0].textContent;
        count.textContent = shown === cards.length ? `${shown} projects`
            : `${shown} of ${cards.length} projects · ${label}` + (onlyDemos ? " · Demos only" : "");
    }

    if (category && count && filters && window.GalleryFilter) {
        const options = Array.from(category.options, option => option.value);
        function restoreCategory() {
            category.value = window.GalleryFilter.read(window.location.href, options);
            demos.setAttribute("aria-pressed", String(new URL(location.href).searchParams.get("demos") === "1"));
            filterProjects();
        }
        restoreCategory();
        filters.hidden = false;
        if (location.protocol !== "file:") window.addEventListener("popstate", restoreCategory);
        function updateFilters() {
            filterProjects(true);
            const address = window.GalleryFilter.write(window.location.href, category.value);
            if (demos.getAttribute("aria-pressed") === "true") address.searchParams.set("demos", "1");
            else address.searchParams.delete("demos");
            if (location.protocol !== "file:") window.history.replaceState(null, "", address);
        }
        category.addEventListener("change", updateFilters);
        demos.addEventListener("click", () => {
            demos.setAttribute("aria-pressed", String(demos.getAttribute("aria-pressed") !== "true"));
            updateFilters();
        });
        empty.querySelector("button").addEventListener("click", () => {
            category.value = "all";
            demos.setAttribute("aria-pressed", "false");
            updateFilters();
            category.focus();
        });
    }

    document.querySelectorAll("[data-project-gallery]").forEach((opener) => {
        const key = opener.dataset.projectGallery;
        const items = projectData[key]?.media?.items;
        if (!items?.length || !items.every(isBundledImage)) return;
        opener.addEventListener("click", (event) => {
            // Preserve normal modified-click/new-tab behavior and no-script image links.
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
            event.preventDefault();
            openModal(key, 0, opener);
        });
        const preview = opener.closest(".project-preview");
        const image = preview.querySelector("img");
        const unavailable = () => {
            if (preview !== opener) {
                image.alt = "Screenshot unavailable. Open the viewer to retry.";
                return;
            }
            opener.classList.add("is-unavailable");
            opener.querySelector(".preview-note").textContent = "Screenshot unavailable. Open the viewer to retry.";
        };
        image?.addEventListener("error", unavailable, { once: true });
        if (image?.complete && !image.naturalWidth) unavailable();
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
        overlay.className = "project-dialog";
        overlay.setAttribute("aria-label", "Image gallery");

        overlay.innerHTML = `
            <header class="gallery-dialog-header">
                <h2 id="gallery-dialog-title">Project screenshots</h2>
                <button type="button" class="button modal-close" aria-label="Close gallery" autofocus>Close</button>
            </header>
            <div class="modal-media-container"><div class="modal-media"></div></div>
            <footer class="modal-footer">
                <p class="modal-caption"></p>
                <div class="gallery-dialog-controls">
                    <button type="button" class="button modal-nav modal-prev" aria-label="Previous image">Previous</button>
                    <p class="modal-counter" aria-live="polite" aria-atomic="true"></p>
                    <button type="button" class="button modal-nav modal-next" aria-label="Next image">Next</button>
                </div>
            </footer>
        `;
        overlay.setAttribute("aria-labelledby", "gallery-dialog-title");
        overlay.removeAttribute("aria-label");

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
        modal.overlay.querySelector("h2").textContent = project.title + " screenshots";

        renderCurrentItem();
        updateNavButtons();

        modal.overlay.showModal();
        document.body.style.overflow = "hidden";
        modal.closeBtn.focus({ preventScroll: true });
    }

    function closeModal() {
        if (modal.overlay.open) {
            modal.overlay.close();
            // Restore focus now. A queued close event must not steal a later keystroke.
            finishClose();
        }
    }

    function finishClose() {
        if (!currentProject || modal.overlay.open) return;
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
        modal.counter.textContent = `${currentIndex + 1} of ${items.length}`;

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

})();
