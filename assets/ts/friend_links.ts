import { Solitude } from "./core/api";

(() => {
  let siteConfig = Solitude.config;
  let config = siteConfig.friend_links;
  const requests = new Map();

  const createElement = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) {
      element.textContent = String(text);
    }
    return element;
  };

  const resolveSiteUrl = (value) => {
    if (!value) return "";
    const url = String(value);
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return url;

    const root = config.base || "/";
    if (url.startsWith("/")) {
      return url.startsWith(root) ? url : `${root.replace(/\/$/, "")}${url}`;
    }
    return `${root}${url}`;
  };

  const siteHref = (value) => {
    const resolved = resolveSiteUrl(value);
    if (!resolved) return "";
    try {
      const url = new URL(resolved, document.baseURI);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
    } catch {
      return "";
    }
  };

  const setSiteLink = (anchor, value) => {
    const href = siteHref(value);
    if (!href) return;
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer nofollow";
  };

  const createImage = (src, alt, className) => {
    const image = createElement("img", className);
    image.alt = alt || "";
    image.loading = "lazy";
    const resolvedSrc = resolveSiteUrl(src) || config.default_avatar;

    if (siteConfig.lazyload.enable) {
      image.src = config.placeholder || config.default_avatar;
      image.dataset.lazySrc = resolvedSrc;
    } else {
      image.src = resolvedSrc;
    }
    image.addEventListener(
      "error",
      () => {
        image.removeAttribute("data-lazy-src");
        image.src = config.default_avatar;
      },
      { once: true }
    );
    return image;
  };

  const shuffle = (items) => {
    const shuffled = [...items];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[randomIndex]] = [
        shuffled[randomIndex],
        shuffled[index],
      ];
    }
    return shuffled;
  };

  const createTag = (item) => {
    if (!item.tag) return null;
    const tag = createElement("span", "site-card-tag", item.tag);
    if (item.color === "vip" || item.color === "speed") {
      tag.classList.add(item.color);
      tag.append(createElement("i", "light"));
    } else if (item.color) {
      tag.style.backgroundColor = item.color;
    }
    return tag;
  };

  const createItemLink = (item, group) => {
    const wrapper = createElement("div", "flink-list-item");
    const tag = createTag(item);
    if (tag) {
      wrapper.append(tag);
      if (group.sort) wrapper.classList.add(...String(item.tag).split(/\s+/).filter(Boolean));
    }

    const anchor = createElement("a", "cf-friends-link");
    setSiteLink(anchor, item.link);
    anchor.title = item.name || "";
    const avatar = item.avatar ? `${item.avatar}${group.suffix || ""}` : "";
    anchor.append(createImage(avatar, "", "flink-avatar cf-friends-avatar no-lightbox"));

    const info = createElement("div", "flink-item-info");
    info.append(createElement("span", "flink-item-name cf-friends-name", item.name));
    const description = createElement("span", "flink-item-desc", item.descr);
    description.title = item.descr || "";
    info.append(description);
    anchor.append(info);
    wrapper.append(anchor);
    return wrapper;
  };

  const setSortMode = (button: HTMLButtonElement, random: boolean) => {
    button.dataset.sortMode = random ? "random" : "default";
    button.setAttribute("aria-pressed", String(random));
    button.querySelector("span").textContent = random ? config.random_sort : config.default_sort;
    button.title = `${config.sort_label} · ${random ? config.default_sort : config.random_sort}`;
  };

  const createGroupHeading = (group, listId) => {
    const row = createElement("div", "flink-normal-title-row");
    const content = createElement("div", "flink-normal-title-content");
    const heading = createElement("h2", "", group.class_name);
    heading.id = `${listId}-title`;
    heading.append(" ", createElement("span", "flink-title-count", group.link_list.length));
    content.append(heading);
    const description = group.class_desc || group.descr;
    if (description) content.append(createElement("div", "flink-desc", description));

    const controls = createElement("div", "flink-normal-scroll-controls");
    const href = siteHref(group.title_link);
    if (href && group.title_link_text) {
      const link = createElement("a", "flink-group-link", group.title_link_text);
      link.href = href;
      controls.append(link);
    }

    const sort = createElement("button", "flink-normal-sort-btn");
    sort.type = "button";
    sort.disabled = group.link_list.length < 2;
    sort.setAttribute("aria-label", `${config.sort_label} (${config.default_sort} / ${config.random_sort})`);
    sort.setAttribute("aria-controls", listId);
    const sortIcon = createElement("i", "solitude fas fa-shuffle");
    sortIcon.setAttribute("aria-hidden", "true");
    sort.append(sortIcon, createElement("span"));
    setSortMode(sort, !sort.disabled);
    controls.append(sort);

    [
      ["left", config.scroll_left],
      ["right", config.scroll_right],
    ].forEach(([direction, label]) => {
      const button = createElement("button", "flink-normal-scroll-btn");
      button.type = "button";
      button.disabled = true;
      button.dataset.direction = direction;
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-controls", listId);
      button.title = label;
      controls.append(button);
    });

    row.append(content, controls);
    return row;
  };

  const createCard = (item, group) => {
    const card = createElement("div", "site-card");
    const tag = createTag(item);
    if (tag) card.append(tag);

    const imageLink = createElement("a", "img");
    setSiteLink(imageLink, item.link);
    imageLink.title = item.name || "";
    const cover = item.topimg ? `${item.topimg}${group.topimg_suffix || ""}` : item.avatar;
    imageLink.append(createImage(cover, item.name, "flink-avatar no-lightbox"));

    const infoLink = createElement("a", "info cf-friends-link");
    setSiteLink(infoLink, item.link);
    infoLink.title = item.name || "";
    const avatar = createElement("div", "site-card-avatar");
    avatar.append(
      createImage(
        item.avatar ? `${item.avatar}${group.suffix || ""}` : "",
        "",
        "flink-avatar cf-friends-avatar no-lightbox"
      ),
      createElement("div", "img-alt is-center", item.name)
    );
    const text = createElement("div", "site-card-text");
    text.append(createElement("span", "title cf-friends-name", item.name));
    const description = createElement("span", "desc", item.descr);
    description.title = item.descr || "";
    text.append(description);
    infoLink.append(avatar, text);
    card.append(imageLink, infoLink);
    return card;
  };

  const createGroup = (group, index) => {
    const section = createElement("section", "flink-group");
    const cards = group.type === "card";
    const track = createElement("div", `friend-links-track ${cards ? "site-card-group" : "flink-list"}`);
    track.id = `flink-list-${index}`;
    track.setAttribute("role", "list");
    track.style.setProperty("--flink-count", String(group.link_list.length));
    const items = group.link_list.map((item, order) => {
      const card = cards ? createCard(item, group) : createItemLink(item, group);
      card.dataset.defaultOrder = String(order);
      card.setAttribute("role", "listitem");
      return card;
    });
    shuffle(items).forEach(card => track.append(card));
    section.setAttribute("aria-labelledby", `${track.id}-title`);
    section.append(createGroupHeading(group, track.id), track);
    return section;
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const bindGroup = (group: HTMLElement) => {
    const track = group.querySelector<HTMLElement>(".friend-links-track");
    const sort = group.querySelector<HTMLButtonElement>(".flink-normal-sort-btn");
    const left = group.querySelector<HTMLButtonElement>('[data-direction="left"]');
    const right = group.querySelector<HTMLButtonElement>('[data-direction="right"]');
    const updateArrows = () => {
      left.disabled = track.scrollLeft <= 1;
      right.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 1;
    };
    const scroll = (direction: number) => {
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const columnWidth = track.firstElementChild.getBoundingClientRect().width + gap;
      const columns = Math.max(1, Math.floor((track.clientWidth + gap + 1) / columnWidth));
      track.scrollBy({
        left: direction * columnWidth * columns,
        behavior: reducedMotion.matches ? "instant" : "smooth",
      });
    };
    Solitude.listen(left, "click", () => scroll(-1));
    Solitude.listen(right, "click", () => scroll(1));
    Solitude.listen(track, "scroll", updateArrows, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateArrows);
      observer.observe(track);
      Solitude.onPageCleanup(() => observer.disconnect());
    } else {
      Solitude.listen(window, "resize", updateArrows);
    }
    updateArrows();

    Solitude.listen(sort, "click", () => {
      const random = sort.dataset.sortMode === "default";
      const items = Array.from(track.children) as HTMLElement[];
      const ordered = random ? shuffle(items) : items.sort(
        (a, b) => Number(a.dataset.defaultOrder) - Number(b.dataset.defaultOrder)
      );
      // Even a group of two should visibly change on shuffle.
      if (random && ordered.every((card, index) => card === items[index])) ordered.reverse();
      track.append(...ordered);
      track.scrollTo({ left: 0, behavior: "instant" });
      setSortMode(sort, random);
      updateArrows();
    });
  };

  const revealCards = (target: HTMLElement) => {
    if (reducedMotion.matches || typeof IntersectionObserver === "undefined") return;
    const cards = target.querySelectorAll<HTMLElement>(".friend-links-track > *");
    if (!cards.length) return;

    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter(entry => entry.isIntersecting);
      visible.forEach((entry, index) => {
        const card = entry.target as HTMLElement;
        observer.unobserve(card);
        card.style.setProperty("--flink-delay", `${Math.min(index, 10) * 20}ms`);
        card.classList.replace("flink-pending", "flink-entering");
      });
    }, { rootMargin: "80px 0px" });

    const finish = (card: HTMLElement) => {
      card.classList.remove("flink-pending", "flink-entering");
      card.style.removeProperty("--flink-delay");
    };
    const finishAnimation = (event: AnimationEvent) => {
      if (event.animationName === "flink-enter") finish(event.target as HTMLElement);
    };
    Solitude.listen(target, "animationend", finishAnimation);
    Solitude.listen(target, "animationcancel", finishAnimation);
    Solitude.listen(target, "focusin", (event) => {
      const card = event.target.closest(".flink-pending, .flink-entering");
      if (card) {
        observer.unobserve(card);
        finish(card);
      }
    });
    cards.forEach(card => {
      card.classList.add("flink-pending");
      observer.observe(card);
    });
    Solitude.onPageCleanup(() => {
      observer.disconnect();
      target.querySelectorAll<HTMLElement>(".flink-pending, .flink-entering").forEach(finish);
    });
  };

  const boundLists = new WeakSet<HTMLElement>();
  const bindList = (target: HTMLElement) => {
    if (boundLists.has(target)) return;
    target.querySelectorAll<HTMLElement>(".flink-group").forEach(bindGroup);
    boundLists.add(target);
    Solitude.onPageCleanup(() => boundLists.delete(target));
  };

  const load = () => {
    siteConfig = Solitude.config;
    config = siteConfig.friend_links;
    const path = config.path;
    if (!requests.has(path)) {
      const request = fetch(path, { credentials: "same-origin" })
        .then((response) => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.json();
        })
        .then((data) => {
          if (!data || !Array.isArray(data.links)) {
            throw new TypeError("Invalid friend links data");
          }
          for (const group of data.links) {
            if (!Array.isArray(group?.link_list) || group.link_list.some((item) => !item || typeof item !== "object")) {
              throw new TypeError("Invalid friend link group");
            }
          }
          return data;
        })
        .catch((error) => {
          requests.delete(path);
          throw error;
        });
      requests.set(path, request);
    }
    return requests.get(path);
  };

  const createError = (retry, compact = false) => {
    const status = createElement(
      "div",
      `friend-links-status is-error${compact ? " is-compact" : ""}`
    );
    status.setAttribute("role", "alert");
    status.append(createElement("span", "", config.error));
    const button = createElement("button");
    button.type = "button";
    button.append(
      createElement("i", "solitude fas fa-arrows-rotate"),
      createElement("span", "", config.retry)
    );
    button.addEventListener("click", retry, { once: true });
    status.append(button);
    return status;
  };

  const refreshLazyload = () => {
    if (!siteConfig.lazyload.enable) return;
    if (window.lazyLoadInstance) window.lazyLoadInstance.update();
  };

  const renderList = async (target) => {
    try {
      const data = await load();
      if (!target.isConnected) return;
      if (target.dataset.friendLinksLoaded === "true") {
        bindList(target);
        return;
      }
      const fragment = document.createDocumentFragment();
      let total = 0;
      data.links.forEach((group, index) => {
        total += group.link_list.length;
        fragment.append(createGroup(group, index));
      });
      if (!total) {
        const empty = createElement("p", "friend-links-status", config.empty);
        empty.setAttribute("role", "status");
        fragment.append(empty);
      }
      target.replaceChildren(fragment);
      target.dataset.friendLinksLoaded = "true";
      bindList(target);
      revealCards(target);
      refreshLazyload();
    } catch (error) {
      if (!target.isConnected) return;
      console.error("Unable to load friend links:", error);
      target.replaceChildren(createError(init));
    }
  };

  const renderBanner = async (target) => {
    try {
      const data = await load();
      if (!target.isConnected || target.dataset.friendLinksLoaded === "true") return;
      const links = [];
      for (const group of data.links) {
        links.push(...group.link_list.slice(0, 30 - links.length));
        if (links.length === 30) break;
      }
      const random = target.closest("#banners")?.querySelector('[data-solitude-action="travelling"]');
      if (random) random.disabled = !links.length;
      if (!links.length) {
        target.replaceChildren();
        target.dataset.friendLinksLoaded = "true";
        return;
      }

      // Form complete pairs and duplicate the track for the seamless marquee.
      const repeats = Math.max(1, Math.floor(24 / links.length));
      const cycle = Array.from({ length: repeats }, () => links).flat();
      if (cycle.length % 2) cycle.push(cycle[0]);
      const track = cycle.concat(cycle);
      const wrapper = createElement("div", "tags-group-wrapper");
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < track.length; i += 2) {
        const pair = createElement("div", "tags-group-icon-pair");
        for (const item of track.slice(i, i + 2)) {
          const anchor = createElement("a", "tags-group-icon");
          setSiteLink(anchor, item.link);
          anchor.title = item.name || "";
          anchor.append(
            createImage(item.avatar ? `${item.avatar}${data.banner_suffix || ""}` : "", "", "no-lightbox"),
            createElement("span", "tags-group-title", item.name)
          );
          pair.append(anchor);
        }
        fragment.append(pair);
      }
      wrapper.append(fragment);
      target.replaceChildren(wrapper);
      target.dataset.friendLinksLoaded = "true";
      refreshLazyload();
    } catch (error) {
      if (!target.isConnected) return;
      console.error("Unable to load friend links banner:", error);
      target.replaceChildren();
    }
  };

  const visitableLinks = (data) => data.links.flatMap((group) =>
    group.link_list.map((item) => ({ name: item.name, link: siteHref(item.link) }))
  ).filter((item) => item.link);

  const renderFooter = async () => {
    const target = document.getElementById("friend-links-in-footer");
    if (!target) return;
    try {
      const data = await load();
      if (!target.isConnected) return;
      const links = visitableLinks(data);
      const fragment = document.createDocumentFragment();
      const available = [...links];
      const count = Math.min(3, available.length);
      for (let index = 0; index < count; index += 1) {
        const selectedIndex = Solitude.randomNum(available.length);
        const selected = available.splice(selectedIndex, 1)[0];
        const anchor = createElement("a", "footer-item", selected.name);
        anchor.href = selected.link;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer nofollow";
        fragment.append(anchor);
      }
      const more = createElement("a", "footer-item", config.more);
      more.href = config.more_url;
      fragment.append(more);
      target.replaceChildren(fragment);
    } catch (error) {
      if (!target.isConnected) return;
      console.error("Unable to load random friend links:", error);
      target.replaceChildren(createError(renderFooter, true));
    }
  };

  const init = () => {
    const list = document.querySelector("[data-friend-links-list]");
    const banner = document.querySelector("[data-friend-links-banner]");
    if (list) renderList(list);
    if (banner) renderBanner(banner);
  };

  Solitude.travelling = async () => {
    try {
      const data = await load();
      const links = visitableLinks(data);
      if (!links.length) throw new Error("No friend links available");
      const link = links[Solitude.randomNum(links.length)];
      Solitude.snackbarShow(config.random.replace(/\$\{name}/, link.name), config.to, 8000, () => {
        window.open(link.link, "_blank", "noopener,noreferrer");
      });
    } catch (error) {
      console.error("Unable to select a random friend link:", error);
      Solitude.snackbarShow(config.error, true, 3000);
    }
  };

  Solitude.randomLinksList = renderFooter;
  Solitude.friendLinks = { init, load };
})();
