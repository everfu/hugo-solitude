import { Solitude } from "./core/api";
import { lifecycle } from "./core/lifecycle";
import { playMessageBarrage } from "./message-barrage";
import { createValineEmojiRenderer } from "./valine-emoji";
import type { CommentProvider } from "./types";

interface ValineRecord {
  objectId?: string;
  pid?: string;
  rid?: string;
  nick?: string;
  mail?: string;
  comment?: string;
  url?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface NormalizedComment {
  id: string;
  nick: string;
  participantKey: string;
  content: string;
  url: string;
  title: string;
  avatar: string;
  date: string;
}

interface CommentRuntimeConfiguration {
  routes?: Record<string, string>;
  default_avatar?: string;
  barrage_script?: string;
}

const valineObjectId = /^[0-9a-f]{24}$/i;
const routeChunkSize = 40;
const valinePageSize = 1000;
const postCardAvatarLimit = 5;
const aggregateCacheVersion = 4;
let renderSummary: ReturnType<typeof createValineEmojiRenderer>;
let aggregateRequest: Promise<NormalizedComment[]> | null = null;
let countRequest: Promise<number> | null = null;
let md5Request: Promise<((value: string) => string) | undefined> | null = null;
const postCardRequests = new Map<string, Promise<NormalizedComment[]>>();

const providers = () =>
  String(Solitude.config.comment?.use || "")
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean) as CommentProvider[];

const runtimeConfig = () =>
  (Solitude.config.comment_runtime || {}) as CommentRuntimeConfiguration;

const valineConfig = () => {
  const config = Solitude.config.valine || {};
  return config;
};

const valineReady = () => {
  const config = valineConfig();
  return Boolean(config.appId && config.appKey && config.serverURLs);
};

const commentText = (key: string, fallback: string) =>
  Solitude.config.lang?.comments?.[key] || fallback;

const formatCommentText = (
  key: string,
  fallback: string,
  values: Record<string, string | number>
) =>
  Object.entries(values).reduce(
    (text, [name, value]) =>
      text.split(`\${${name}}`).join(String(value)),
    commentText(key, fallback)
  );

const routeEntries = () => Object.entries(runtimeConfig().routes || {});

const chunks = <T>(items: T[], size: number) => {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
};

const stableSignature = (source: string) => {
  let hash = 5381;
  for (let index = 0; index < source.length; index += 1) {
    hash = ((hash << 5) + hash) ^ source.charCodeAt(index);
  }
  return (hash >>> 0).toString(36);
};

const requestValine = async (parameters: Record<string, string | number>, signal?: AbortSignal) => {
  const config = valineConfig();
  const endpoint = new URL(
    `${String(config.serverURLs).replace(/\/$/, "")}/1.1/classes/Comment`
  );
  Object.entries(parameters).forEach(([key, value]) =>
    endpoint.searchParams.set(key, String(value))
  );
  const response = await fetch(endpoint, {
    signal,
    headers: {
      "X-LC-Id": String(config.appId),
      "X-LC-Key": String(config.appKey),
      "Content-Type": "application/json",
    },
  });
  if (!response.ok) throw new Error(`Valine request failed with ${response.status}`);
  return response.json();
};

const loadMd5 = (source?: string) => {
  if (typeof (window as any).md5 === "function") {
    return Promise.resolve((window as any).md5 as (value: string) => string);
  }
  if (md5Request) return md5Request;
  md5Request = source
    ? Solitude.loadScript(source)
        .then(() =>
          typeof (window as any).md5 === "function"
            ? ((window as any).md5 as (value: string) => string)
            : undefined
        )
        .catch(() => undefined)
    : Promise.resolve(undefined);
  return md5Request;
};

const summarize = (source: string, labels: { image: string; link: string; code: string }) =>
  String(source)
    .replace(/```[\s\S]*?```/g, labels.code)
    .replace(/<pre[\s\S]*?<\/pre>/gi, labels.code)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, labels.image)
    .replace(/<img\b[^>]*>/gi, labels.image)
    .replace(/\[[^\]]*\]\([^)]*\)/g, labels.link)
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, labels.link)
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 150);

const normalizeRecords = async (records: ValineRecord[]) => {
  const config = Solitude.config;
  const runtime = (config.comment_runtime || {}) as CommentRuntimeConfiguration;
  const routes = runtime.routes || {};
  const language = config.lang?.comments || {};
  const labels = {
    image: `[${language.image || "Image"}]`,
    link: `[${language.link || "Link"}]`,
    code: `[${language.code || "Code"}]`,
  };
  const avatarRoot = String(config.comment?.avatar || "https://weavatar.com")
    .replace(/\/$/, "")
    .replace(/\/avatar$/, "");
  const defaultAvatar = runtime.default_avatar || "/img/default_avatar.avif";
  const md5 = records.some(record => routes[record.url || ""] && record.mail?.trim())
    ? await loadMd5(config.cdn?.blueimp_md5)
    : undefined;
  const avatars = new Map<string, string>();
  const result: NormalizedComment[] = [];
  for (const record of records) {
    const url = String(record.url || "");
    if (!routes[url]) continue;
    const nick = String(record.nick || "").trim() || language.anonymous || "Anonymous";
    const mail = String(record.mail || "").trim().toLowerCase();
    let avatar = defaultAvatar;
    if (md5 && mail) {
      avatar = avatars.get(mail) || `${avatarRoot}/avatar/${md5(mail)}`;
      avatars.set(mail, avatar);
    }
    result.push({
      id: String(record.objectId || `${url}-${record.createdAt || ""}`),
      nick,
      participantKey: mail ? `mail:${stableSignature(mail)}` : `nick:${nick.toLocaleLowerCase()}`,
      content: record.comment ? summarize(record.comment, labels) : "",
      url,
      title: routes[url],
      avatar,
      date: String(record.updatedAt || record.createdAt || ""),
    });
  }
  return result;
};

const aggregateLimit = () =>
  Math.max(
    Number(Solitude.config.comment?.newest_comment?.limit || 5),
    Number(Solitude.config.recent_comments?.limit || 50),
    8
  );

const cacheTtl = () => {
  const values = [
    Solitude.config.comment?.newest_comment?.storage,
    Solitude.config.console?.recentComment?.storage,
    Solitude.config.recent_comments?.cache,
  ]
    .map(Number)
    .filter((value) => Number.isFinite(value) && value > 0);
  return values.length ? Math.min(...values) : 0;
};

const routeCacheSignature = () => {
  const source = routeEntries()
    .map(([path]) => path)
    .sort()
    .join("|");
  return stableSignature(source);
};

const aggregateCacheKey = () =>
  `valine-hugo-comments:v${aggregateCacheVersion}:${location.host}:${routeCacheSignature()}`;
const countCacheKey = () =>
  `valine-hugo-count:v${aggregateCacheVersion}:${location.host}:${routeCacheSignature()}`;
const postCardCacheKey = (signature: string) =>
  `valine-hugo-post-card:v${aggregateCacheVersion}:${location.host}:${signature}`;

const fetchAggregateComments = () => {
  if (aggregateRequest) return aggregateRequest;
  const routes = routeEntries();
  const allowed = new Set(routes.map(([path]) => path));
  const cached = Solitude.saveToLocal.get<NormalizedComment[]>(aggregateCacheKey());
  if (cached) {
    aggregateRequest = Promise.resolve(cached.filter((item) => allowed.has(item.url)));
    return aggregateRequest;
  }
  aggregateRequest = (async () => {
    if (!routes.length) return [];
    const limit = aggregateLimit();
    const responses = await Promise.all(
      chunks(
        routes.map(([path]) => path),
        routeChunkSize
      ).map((paths) =>
        requestValine({
          where: JSON.stringify({ url: { $in: paths } }),
          order: "-createdAt",
          limit,
        })
      )
    );
    const records = responses.flatMap((response) => response.results || []);
    const unique = [
      ...new Map(records.map((record) => [record.objectId, record])).values(),
    ] as ValineRecord[];
    const result = (await normalizeRecords(unique))
      .sort((left, right) => Date.parse(right.date) - Date.parse(left.date))
      .slice(0, limit);
    if (result.length) {
      Solitude.saveToLocal.set(aggregateCacheKey(), result, cacheTtl());
    }
    return result;
  })().catch((error) => {
    aggregateRequest = null;
    throw error;
  });
  return aggregateRequest;
};

const valineSummaryKeys = "objectId,nick,mail,url,createdAt,updatedAt";

const fetchCommentsForPaths = async (paths: string[], keys: string, signal?: AbortSignal) => {
  // Valine can store decoded paths while Hugo emits percent-encoded permalinks.
  const permalinks = new Map(paths.map(path => [decodeURI(path), path]));
  for (const path of paths) permalinks.set(path, path);
  const records = new Map<string, ValineRecord>();
  for (const pathGroup of chunks([...permalinks.keys()], routeChunkSize)) {
    let skip = 0;
    while (true) {
      const response = await requestValine({
        where: JSON.stringify({ url: { $in: pathGroup } }),
        keys,
        order: "-createdAt,objectId",
        limit: valinePageSize,
        skip,
      }, signal);
      const page = (response.results || []) as ValineRecord[];
      for (const record of page) {
        const url = permalinks.get(record.url || "");
        if (!url) continue;
        const key = record.objectId || `${url}-${record.createdAt || ""}-${record.nick || ""}`;
        records.set(key, url === record.url ? record : { ...record, url });
      }
      if (page.length < valinePageSize) break;
      skip += page.length;
    }
  }
  return (await normalizeRecords([...records.values()])).sort(
    (left, right) => Date.parse(right.date) - Date.parse(left.date)
  );
};

const fetchPostCardComments = (paths: string[]) => {
  const availableRoutes = runtimeConfig().routes || {};
  const allowedPaths = [...new Set(paths)]
    .filter((path) => Boolean(availableRoutes[path]))
    .sort();
  if (!allowedPaths.length) return Promise.resolve([]);
  const signature = stableSignature(allowedPaths.join("|"));
  const activeRequest = postCardRequests.get(signature);
  if (activeRequest) return activeRequest;
  const cached = Solitude.saveToLocal.get<NormalizedComment[]>(
    postCardCacheKey(signature)
  );
  if (cached) {
    const result = Promise.resolve(
      cached.filter((comment) => allowedPaths.includes(comment.url))
    );
    postCardRequests.set(signature, result);
    return result;
  }

  const request = (async () => {
    const result = await fetchCommentsForPaths(allowedPaths, valineSummaryKeys);
    Solitude.saveToLocal.set(postCardCacheKey(signature), result, cacheTtl());
    return result;
  })();

  postCardRequests.set(signature, request);
  void request.catch(() => postCardRequests.delete(signature));
  return request;
};

const fetchAggregateCount = () => {
  if (countRequest) return countRequest;
  const cached = Solitude.saveToLocal.get<number>(countCacheKey());
  if (typeof cached === "number") {
    countRequest = Promise.resolve(cached);
    return countRequest;
  }
  const paths = routeEntries().map(([path]) => path);
  countRequest = (async () => {
    if (!paths.length) return 0;
    const responses = await Promise.all(
      chunks(paths, routeChunkSize).map((group) =>
        requestValine({
          where: JSON.stringify({ url: { $in: group } }),
          count: 1,
          limit: 0,
        })
      )
    );
    const count = responses.reduce(
      (total, response) => total + Number(response.count || 0),
      0
    );
    if (count > 0) {
      Solitude.saveToLocal.set(countCacheKey(), count, cacheTtl());
    }
    return count;
  })().catch((error) => {
    countRequest = null;
    throw error;
  });
  return countRequest;
};

const fetchPageComments = async (path: string) => {
  const response = await requestValine({
    where: JSON.stringify({ url: decodeURI(path) }),
    order: "-createdAt",
    count: 1,
    limit: 1000,
  });
  return { records: (response.results || []) as ValineRecord[], total: Number(response.count) };
};

const setStatus = (container: Element, message: string, state: string) => {
  const status = document.createElement("div");
  status.className = `comment-status is-${state}`;
  status.textContent = message;
  container.replaceChildren(status);
};

const createAvatar = (comment: NormalizedComment) => {
  const image = document.createElement("img");
  image.className = "nolazyload";
  image.src = comment.avatar;
  image.alt = comment.nick;
  image.loading = "lazy";
  image.addEventListener(
    "error",
    () => {
      image.src = runtimeConfig().default_avatar || "/img/default_avatar.avif";
    },
    { once: true }
  );
  return image;
};

const renderPostCardParticipants = async () => {
  const containers = [
    ...document.querySelectorAll<HTMLElement>(
      ".post-card-commenters[data-comment-path]"
    ),
  ].filter((container) => !container.dataset.commentState);
  if (!containers.length) return;

  containers.forEach((container) => {
    container.dataset.commentState = "loading";
  });

  try {
    const comments = await fetchPostCardComments(
      containers.map((container) => container.dataset.commentPath || "")
    );
    const participantsByPath = new Map<
      string,
      Map<string, NormalizedComment>
    >();
    comments.forEach((comment) => {
      const participants =
        participantsByPath.get(comment.url) ||
        new Map<string, NormalizedComment>();
      if (!participants.has(comment.participantKey)) {
        participants.set(comment.participantKey, comment);
      }
      participantsByPath.set(comment.url, participants);
    });

    containers.forEach((container) => {
      if (!container.isConnected) return;
      const pathParticipants = participantsByPath
        .get(container.dataset.commentPath || "")
        ?.values();
      const participants = [...(pathParticipants || [])];
      if (!participants.length) {
        container.dataset.commentState = "empty";
        return;
      }

      const visible = participants.slice(0, postCardAvatarLimit);
      const remaining = participants.length - visible.length;
      const fragment = document.createDocumentFragment();
      visible.forEach((comment) => {
        const item = document.createElement("span");
        item.className = "post-card-commenter";
        item.title = comment.nick;
        item.setAttribute("aria-hidden", "true");
        const avatar = createAvatar(comment);
        avatar.alt = "";
        item.append(avatar);
        fragment.append(item);
      });

      const moreText = remaining
        ? formatCommentText(
            "moreParticipants",
            "${count} more participants",
            { count: remaining }
          )
        : "";
      if (remaining) {
        const more = document.createElement("span");
        more.className = "post-card-commenter-more";
        more.textContent = `+${remaining}`;
        more.title = moreText;
        more.setAttribute("aria-hidden", "true");
        fragment.append(more);
      }

      const names = visible.map((comment) => comment.nick).join(", ");
      const participantText = formatCommentText(
        "participants",
        "Comment participants: ${names}",
        { names }
      );
      container.setAttribute("role", "group");
      container.setAttribute(
        "aria-label",
        moreText ? `${participantText}; ${moreText}` : participantText
      );
      container.replaceChildren(fragment);
      container.hidden = false;
      container.dataset.commentState = "ready";
      container.parentElement
        ?.querySelector<HTMLElement>(".article-meta.tags")
        ?.setAttribute("hidden", "");
    });

    window.lazyLoadInstance?.update?.();
  } catch {
    containers.forEach((container) => {
      if (container.isConnected) container.dataset.commentState = "error";
    });
  }
};

const refreshTimes = (container: Element) => {
  Solitude.changeTimeFormat?.(container.querySelectorAll("time"));
  window.lazyLoadInstance?.update?.();
  Solitude.pjax?.refresh?.();
};

const commentPermalink = (comment: NormalizedComment) => {
  const link = new URL(comment.url, location.href);
  link.hash = valineObjectId.test(comment.id) ? comment.id : "post-comment";
  return link.href;
};

const renderAside = (container: Element, comments: NormalizedComment[]) => {
  const limit = Number(Solitude.config.comment?.newest_comment?.limit || 5);
  const items = comments.slice(0, limit);
  container.setAttribute("aria-busy", "false");
  if (!items.length) {
    setStatus(container, commentText("empty", "No comments yet"), "empty");
    return;
  }
  const fragment = document.createDocumentFragment();
  items.forEach((comment) => {
    const item = document.createElement("a");
    item.className = "aside-list-item";
    item.href = commentPermalink(comment);
    item.title = comment.title;
    const thumbnail = document.createElement("div");
    thumbnail.className = "thumbnail";
    const avatar = createAvatar(comment);
    avatar.alt = "";
    thumbnail.append(avatar);
    const content = document.createElement("div");
    content.className = "content";
    const meta = document.createElement("div");
    meta.className = "comment-meta";
    const author = document.createElement("span");
    author.className = "comment-author";
    author.textContent = comment.nick;
    const time = document.createElement("time");
    time.className = "datetime";
    time.dateTime = comment.date;
    meta.append(author, time);
    const summary = document.createElement("div");
    summary.className = "comment";
    summary.append(renderSummary(comment.content || commentText("empty", "No comments yet")));
    const source = document.createElement("div");
    source.className = "comment-source";
    const sourceIcon = document.createElement("i");
    sourceIcon.className = "solitude fas fa-file-lines";
    sourceIcon.setAttribute("aria-hidden", "true");
    const sourceTitle = document.createElement("span");
    sourceTitle.textContent = comment.title;
    source.append(sourceIcon, sourceTitle);
    content.append(meta, summary, source);
    item.append(thumbnail, content);
    fragment.append(item);
  });
  container.replaceChildren(fragment);
  refreshTimes(container);
};

const createCommentCard = (comment: NormalizedComment) => {
  const card = document.createElement("a");
  card.className = "comment-card";
  card.title = comment.title;
  card.href = commentPermalink(comment);
  const info = document.createElement("div");
  info.className = "comment-info";
  info.append(createAvatar(comment));
  const user = document.createElement("span");
  user.className = "comment-user";
  user.textContent = comment.nick;
  const userMeta = document.createElement("div");
  userMeta.append(user);
  const time = document.createElement("time");
  time.className = "comment-time";
  time.dateTime = comment.date;
  info.append(userMeta, time);
  const content = document.createElement("div");
  content.className = "comment-content";
  content.append(renderSummary(comment.content || commentText("empty", "No comments yet")));
  const title = document.createElement("div");
  title.className = "comment-title";
  const icon = document.createElement("i");
  icon.className = "solitude fas fa-comment";
  title.append(icon, document.createTextNode(` ${comment.title}`));
  card.append(info, content, title);
  return card;
};

const renderCards = (
  container: Element,
  comments: NormalizedComment[],
  limit: number
) => {
  const items = comments.slice(0, limit);
  if (!items.length) {
    container.textContent = commentText("empty", "No comments yet");
    return;
  }
  container.replaceChildren(...items.map(createCommentCard));
  Solitude.diffDateFormat?.(container.querySelectorAll("time.comment-time"));
  window.lazyLoadInstance?.update?.();
  Solitude.pjax?.refresh?.();
};

const renderAggregateSurfaces = async () => {
  const aside = [...document.querySelectorAll(".card-recent-comment .aside-list")];
  const consoleList = document.querySelector(".console_recentcomments");
  const recentPage = document.querySelector("#page .console_recentcomments.recent-comments-list");
  if (!aside.length && !consoleList && !recentPage) return;
  try {
    const comments = await fetchAggregateComments();
    aside.forEach((container) => renderAside(container, comments));
    if (consoleList) renderCards(consoleList, comments, 6);
    if (recentPage) {
      renderCards(
        recentPage,
        comments,
        Number(Solitude.config.recent_comments?.limit || 50)
      );
    }
  } catch {
    aside.forEach((container) => {
      container.setAttribute("aria-busy", "false");
      setStatus(
        container,
        commentText("error", "Unable to load comments"),
        "error"
      );
    });
    [consoleList, recentPage]
      .filter((container): container is Element => Boolean(container))
      .forEach((container) => {
        container.textContent = commentText("error", "Unable to load comments");
      });
  }
};

const renderAggregateCount = async () => {
  const targets = document.querySelectorAll<HTMLElement>("#valine_allcount, [data-stats-comment-count]");
  if (!targets.length) return;
  try {
    const count = String(await fetchAggregateCount());
    targets.forEach(target => {
      target.textContent = count;
      target.removeAttribute("title");
    });
  } catch {
    targets.forEach(target => {
      target.textContent = "–";
      target.title = commentText("error", "Unable to load comments");
    });
  }
};

const initializePageBarrage = async (card: Element, comments: NormalizedComment[]) => {
  const script = runtimeConfig().barrage_script;
  if (!script) return;
  await Solitude.loadScript(script);
  if (!card.isConnected) return;
  (window as any).initializeCommentBarrage?.(
    comments.map((comment) => ({
      content: comment.content,
      nick: comment.nick,
      avatar: comment.avatar,
      id: comment.id,
      url: comment.url,
    })),
    renderSummary
  );
};

const createMessageBarrageLink = (comment: NormalizedComment) => {
  const link = document.createElement("a");
  link.href = commentPermalink(comment);
  const text = document.createElement("p");
  const author = document.createElement("strong");
  author.textContent = comment.nick;
  text.append(author, ": ", renderSummary(comment.content));
  const avatar = createAvatar(comment);
  avatar.alt = "";
  link.append(avatar, text);
  return link;
};

const initializeMessageBarrage = async () => {
  const container = document.getElementById("barrage");
  if (!container) return;
  const signal = lifecycle.signal;
  const paths = container.dataset.scope === "page"
    ? [location.pathname]
    : Object.keys(runtimeConfig().routes || {});
  const comments = await fetchCommentsForPaths(paths, `${valineSummaryKeys},comment`, signal);
  if (comments.length && !signal.aborted && container.isConnected) {
    playMessageBarrage(container, comments, createMessageBarrageLink, signal);
  }
};

const initializeValineEffects = async (onRecords?: (records: ValineRecord[], total: number) => void) => {
  const card = document.querySelector(".comment-barrage");
  if (!card && !onRecords) return;
  try {
    const { records, total } = await fetchPageComments(location.pathname);
    onRecords?.(records, total);
    if (card?.isConnected) await initializePageBarrage(card, await normalizeRecords(records));
  } catch {
    card?.replaceChildren();
  }
};

const styleValineComposer = (mount: HTMLElement) => {
  const editor = mount.querySelector(".vedit");
  const fields = mount.querySelector(".vheader");
  const actions = mount.querySelector(".vwrap > .vrow");
  const textarea = editor?.querySelector("textarea");
  const toolbar = editor?.querySelector(".vctrl");
  if (!actions || !editor || !toolbar || !textarea) return;
  textarea.setAttribute("aria-label", textarea.placeholder || commentText("submit", "Post comment"));
  textarea.classList.toggle("comment-default-prompt", !valineConfig().option?.placeholder);

  const submit = actions.querySelector(".vsubmit");
  if (submit) submit.textContent = commentText("submit", "Post comment");

  if (fields?.childElementCount) {
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "comment-profile-toggle";
    toggle.textContent = commentText("profile", "Comment details");
    fields.id = "valine-profile";
    toggle.setAttribute("aria-controls", fields.id);
    const setOpen = (open: boolean) => {
      fields.toggleAttribute("hidden", !open);
      toggle.setAttribute("aria-expanded", String(open));
    };
    const required = valineConfig().option?.requiredFields;
    const needsProfile = Array.isArray(required) && required.length > 0;
    setOpen(needsProfile);
    const inputs = Array.from(fields.querySelectorAll("input"));
    const guest = document.createElement("button");
    guest.type = "button";
    guest.className = "comment-profile-toggle";
    guest.textContent = commentText("guest", "Anonymous");
    guest.setAttribute("aria-pressed", "false");
    let savedProfile: string[] | undefined;
    const nick = fields.querySelector<HTMLInputElement>(".vnick");
    const submitLabel = document.createElement("span");
    submit?.replaceChildren(submitLabel);
    const updateSubmit = () => {
      if (!submit) return;
      const name = savedProfile ? guest.textContent : nick?.value.trim();
      submitLabel.textContent = formatCommentText("postAs", "Comment as ${name}", {
        name: name || commentText("visitor", "Guest"),
      });

    };
    nick?.addEventListener("input", updateSubmit);
    updateSubmit();
    const setGuest = (active: boolean) => {
      if (active) savedProfile = inputs.map(input => input.value);
      inputs.forEach((input, index) => {
        input.value = active ? "" : savedProfile?.[index] || "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      if (!active) savedProfile = undefined;
      guest.setAttribute("aria-pressed", String(active));
      updateSubmit();
      setOpen(false);
    };
    toggle.addEventListener("click", () => {
      if (savedProfile) setGuest(false);
      setOpen(fields.hasAttribute("hidden"));
      if (!fields.hasAttribute("hidden")) fields.querySelector("input")?.focus();
    });
    actions.append(toggle);
    if (!needsProfile && !valineConfig().option?.enableQQ) {
      actions.append(guest);
      guest.addEventListener("click", () => {
        setGuest(!savedProfile);
        textarea.focus();
      });
    }
    actions.after(fields);
  }

  // Keep Valine's bound cancel control as the last action in the reply row.
  const cancel = mount.querySelector<HTMLElement>(".vwrap > .cancel-reply");
  if (cancel) {
    cancel.textContent = commentText("cancel", "Cancel");
    cancel.setAttribute("aria-label", cancel.title || cancel.textContent);
    actions.after(cancel);
  }

  const mention = document.createElement("button");
  mention.type = "button";
  mention.className = "vicon comment-mention";
  mention.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M16 8v6a3 3 0 0 0 6 0v-2A10 10 0 1 0 18 20"/></svg>';
  mention.title = commentText("mention", "Mention a commenter");
  mention.setAttribute("aria-label", mention.title);
  const picker = document.createElement("div");
  picker.className = "comment-mentions";
  picker.hidden = true;
  editor.append(picker);
  const closePicker = () => {
    picker.hidden = true;
    mention.setAttribute("aria-expanded", "false");
  };
  closePicker();
  const insertMention = (nick: string) => {
    textarea.setRangeText(nick ? `@${nick} ` : "@", textarea.selectionStart, textarea.selectionEnd, "end");
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    closePicker();
    textarea.focus();
  };
  mention.addEventListener("click", () => {
    if (!picker.hidden) return closePicker();
    const names = new Set(Array.from(mount.querySelectorAll(".vhead .vnick"), el => el.textContent?.trim() || "").filter(Boolean));
    if (!names.size) return insertMention("");
    picker.replaceChildren();
    names.forEach(nick => {
      const choice = document.createElement("button");
      choice.type = "button";
      choice.textContent = `@${nick}`;
      choice.addEventListener("click", () => insertMention(nick));
      picker.append(choice);
    });
    picker.hidden = false;
    mention.setAttribute("aria-expanded", "true");
    picker.querySelector("button")?.focus();
  });
  picker.addEventListener("focusout", event => {
    if (event.relatedTarget !== mention && !picker.contains(event.relatedTarget as Node | null)) closePicker();
  });
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape") { closePicker(); mention.focus(); }
  });
  toolbar.querySelector(".vpreview-btn")?.before(mention);
  const image = document.createElement("button");
  image.type = "button";
  image.className = "vicon";
  image.title = commentText("image", "Image");
  image.setAttribute("aria-label", image.title);
  image.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m4 18 5-5 3 3 4-6 5 7"/></svg>';
  image.addEventListener("click", () => {
    const start = textarea.selectionStart;
    const url = textarea.value.slice(start, textarea.selectionEnd) || "https://";
    textarea.setRangeText(`![](${url})`, start, textarea.selectionEnd, "end");
    textarea.focus();
    textarea.setSelectionRange(start + 4, start + 4 + url.length);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
  toolbar.querySelector(".vpreview-btn")?.before(image);
  const preview = toolbar.querySelector<HTMLElement>(".vpreview-btn");
  if (preview?.title) preview.append(document.createTextNode(preview.title));
  mount.querySelector('.vwrap > .vrow a.vicon[href*="mastering-markdown"]')?.remove();
};

const providerThreads = ".tk-main > .tk-replies, .wl-card > .wl-quote, .atk-main > .atk-comment-children";
const replyCards = ":scope > :is(.vcard, .tk-comment, .wl-card-item, .atk-comment-wrap)";
let threadId = 0;

const threadToggle = (thread: Element) => {
  const parent = thread.matches(".vquote") ? thread.parentElement : thread;
  return parent?.querySelector<HTMLButtonElement>(":scope > .comment-thread-toggle");
};

const setRepliesExpanded = (thread: Element, expanded: boolean) => {
  const toggle = threadToggle(thread);
  if (!toggle) return;
  thread.toggleAttribute("data-replies-folded", !expanded);
  toggle.setAttribute("aria-expanded", String(expanded));
  const remaining = thread.querySelectorAll(replyCards).length - 1;
  const label = expanded
    ? commentText("collapseReplies", "Show fewer replies")
    : formatCommentText("moreReplies", "Show ${count} more", { count: remaining });
  if (toggle.textContent !== label) toggle.textContent = label;
};

const updateReplyDisclosure = (thread: Element) => {
  const replies = thread.querySelectorAll(replyCards);
  let toggle = threadToggle(thread);
  if (replies.length < 2) {
    thread.removeAttribute("data-replies-folded");
    toggle?.remove();
    return;
  }
  if (!toggle) {
    toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "comment-thread-toggle";
    const valineCard = thread.matches(".vquote") && thread.closest(".vcard[id]");
    thread.id ||= valineCard ? `replies-${valineCard.id}` : `solitude-replies-${++threadId}`;
    toggle.setAttribute("aria-controls", thread.id);
    toggle.addEventListener("click", () => setRepliesExpanded(thread, thread.hasAttribute("data-replies-folded")));
    if (thread.matches(".vquote")) thread.after(toggle);
    else thread.append(toggle);
    const hasTarget = Array.from(replies).slice(1).some(reply =>
      reply.matches(":target, [data-comment-target]") || reply.querySelector(":target")
    );
    setRepliesExpanded(thread, hasTarget);
  } else {
    if (toggle.parentElement === thread && thread.lastElementChild !== toggle) thread.append(toggle);
    setRepliesExpanded(thread, toggle.getAttribute("aria-expanded") === "true");
  }
};

const commentTagIcons: [RegExp, string][] = [
  [/^(?:iOS|iPhone|iPadOS|iPad|macOS|Mac OS)\b/i, "fa-brands fa-apple"],
  [/^Windows\b/i, "fa-brands fa-windows"],
  [/^Android\b/i, "fa-brands fa-android"],
  [/^(?:Linux|Ubuntu|Debian|Fedora)\b/i, "fa-brands fa-linux"],
  [/^(?:Mobile )?(?:ChromeOS|Chrome|Chromium|CriOS)\b/i, "fa-brands fa-chrome"],
  [/^(?:Mobile )?Safari\b/i, "fa-brands fa-safari"],
  [/^(?:Microsoft )?Edge\b/i, "fa-brands fa-edge"],
  [/^(?:Mobile )?Firefox\b/i, "fa-brands fa-firefox-browser"],
  [/^Opera\b/i, "fa-brands fa-opera"],
];

const applyCommentTagIcon = (tag: Element) => {
  const label = tag.textContent?.trim() || "";
  const brand = commentTagIcons.find(([pattern]) => pattern.test(label))?.[1];
  const previous = tag.querySelector(":scope > .comment-brand-icon");
  if (!brand) {
    previous?.remove();
    return;
  }
  const icon = previous || document.createElement("i");
  icon.className = `comment-brand-icon ${brand}`;
  if (!previous) {
    icon.setAttribute("aria-hidden", "true");
    tag.prepend(icon);
  }
};

const styleValineThreads = (mount: HTMLElement) => {
  const list = mount.querySelector(".vcards");
  const count = mount.querySelector(".vnum");
  const title = mount.closest("#post-comment")?.querySelector(".comment-head");
  if (!list || !count || !title) return;

  const badge = document.createElement("span");
  badge.className = "comment-total";
  title.append(badge);
  badge.title = title.textContent?.trim() || "";
  const footer = document.createElement("div");
  footer.className = "comment-footer";
  const power = mount.querySelector(".vpower");
  const nativeCount = count.parentElement!;
  power?.before(footer);
  footer.append(nativeCount);
  const sort = document.createElement("div");
  sort.className = "comment-sort";
  const sortLabel = document.createElement("span");
  sortLabel.textContent = commentText("sort", "Sort");
  sort.append(sortLabel);
  footer.append(sort);
  if (power) footer.append(power);

  let byReplies = false;
  let chronological: Element[] = [];
  let hasSorted = false;
  const compactSort = document.createElement("select");
  compactSort.setAttribute("aria-label", sortLabel.textContent);
  const setSort = (index: number) => {
    byReplies = index === 1;
    updateList();
  };
  const sortButtons = [commentText("byTime", "Latest"), commentText("byReplies", "Most replies")].map((label, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.addEventListener("click", () => setSort(index));
    compactSort.add(new Option(label));
    sort.append(button);
    return button;
  });
  compactSort.addEventListener("change", () => setSort(compactSort.selectedIndex));
  sort.append(compactSort);
  const first = document.createElement("span");
  first.className = "comment-first";
  first.textContent = commentText("first", "First comment");
  let total: number | undefined;
  const updateList = () => {
    const roots = Array.from(list.children).filter(el => el.matches(".vcard"));
    const rootCount = Number(count.textContent);
    const allLoaded = roots.length === rootCount;
    const rootLabel = formatCommentText("rootCount", "${count} top-level comments", { count: rootCount });
    nativeCount.title = rootLabel;
    badge.textContent = String(total ?? (rootCount + list.querySelectorAll(".vquote > .vcard").length));

    // Valine initially appends pages in time order and prepends newly posted roots.
    if (!hasSorted || !allLoaded) chronological = roots;
    else chronological = [...roots.filter(el => !chronological.includes(el)), ...chronological.filter(el => roots.includes(el))];
    sort.hidden = !allLoaded || roots.length < 2;
    compactSort.selectedIndex = Number(byReplies);
    sortButtons.forEach((button, index) => button.setAttribute("aria-pressed", String(index === Number(byReplies))));
    if (!allLoaded) {
      hasSorted = false;
      first.remove();
      return;
    }
    const oldest = chronological[chronological.length - 1]?.querySelector(":scope > .vh > .vhead");
    if (oldest && first.parentElement !== oldest) oldest.append(first);
    hasSorted = byReplies && roots.length > 1;
    const ordered = byReplies ? [...chronological].sort((a, b) =>
      b.querySelectorAll(".vquote > .vcard").length - a.querySelectorAll(".vquote > .vcard").length
    ) : chronological;
    ordered.forEach((card, index) => {
      if (list.children[index] !== card) list.insertBefore(card, list.children[index] || null);
    });
  };
  const counter = new MutationObserver(updateList);
  counter.observe(count, { subtree: true, childList: true, characterData: true });

  const parents = new Map<string, string>();
  const updateCards = () => {
    list.querySelectorAll(".vcard").forEach(card => {
      const body = card.querySelector(":scope > .vh");
      const tags = body?.querySelectorAll(":scope > .vhead > .vsys");
      if (tags?.length) {
        const devices = document.createElement("div");
        devices.className = "comment-devices";
        tags.forEach(applyCommentTagIcon);
        devices.append(...tags);
        body?.querySelector(":scope > .vcontent")?.after(devices);
      }
      const root = card.closest(".vcards > .vcard");
      if (body && root && card !== root && !body.querySelector(":scope > .comment-reply-to")) {
        const mention = body.querySelector<HTMLAnchorElement>(":scope > .vcontent > p:first-child > a.at:first-child");
        const parentId = parents.get(card.id) || mention?.hash.slice(1);
        const parent = parentId && document.getElementById(parentId);
        const nick = parent && root.contains(parent) && parent.querySelector(":scope > .vh > .vhead > .vnick");
        if (parent && nick) {
          const context = document.createElement("span");
          context.className = "comment-reply-to";
          const link = document.createElement("a");
          link.href = `#${parent.id}`;
          link.textContent = `@${nick.textContent}`;
          context.append(commentText("replyTo", "Reply to") + " ", link, ":");
          const time = body.querySelector(":scope > .vmeta > .vtime");
          if (time) context.prepend(time, " ");
          body.querySelector(":scope > .vhead")?.after(context);
          // Valine prefixes new replies with the same mention and a comma.
          if (mention && mention.hash === link.hash && mention.nextSibling?.nodeType === Node.TEXT_NODE) {
            const separator = mention.nextSibling;
            if (/^\s*,\s*/.test(separator.textContent || "")) {
              separator.textContent = separator.textContent!.replace(/^\s*,\s*/, "");
              mention.remove();
            }
          }
        }
      }
      if (body && card === root) {
        const quote = body.querySelector(":scope > .vquote");
        if (quote) {
          quote.classList.toggle("comment-thread", !!quote.querySelector(":scope > .vcard"));
          updateReplyDisclosure(quote);
        }
      }
      const reply = body?.querySelector<HTMLElement>(":scope > .vmeta > .vat");
      if (reply) {
        const replies = body?.querySelectorAll(":scope > .vquote > .vcard").length || 0;
        reply.dataset.count = replies ? String(replies) : "";
        const nick = card !== root && body?.querySelector(":scope > .vhead > .vnick")?.textContent;
        reply.title = nick ? `${commentText("replyTo", "Reply to")} @${nick}` : reply.textContent || "";
        reply.setAttribute("aria-label", reply.title);
        reply.setAttribute("role", "button");
        reply.tabIndex = 0;
      }
    });
    updateList();
  };
  updateCards();
  const threads = new MutationObserver(changes => {
    const addedReplies = changes.filter(c => c.target instanceof Element && c.target.matches(".vquote"));
    if (!addedReplies.length && !changes.some(c => c.target === list)) return;

    // On save, Valine appends the reply to the root and returns the inline
    // composer to the panel in the same update. Its rendered card omits pid.
    const previousWrapper = changes.find(c =>
      c.target instanceof HTMLElement && c.target.matches(".vreply-wrapper") &&
      Array.from(c.removedNodes).some(n => n instanceof Element && n.matches(".vwrap"))
    )?.target;
    if (previousWrapper instanceof HTMLElement && previousWrapper.dataset.selfId) {
      const root = previousWrapper.closest(".vcards > .vcard");
      for (const change of addedReplies) {
        if (!root?.contains(change.target)) continue;
        for (const node of change.addedNodes) {
          if (node instanceof HTMLElement && node.matches(".vcard[id]")) {
            parents.set(node.id, previousWrapper.dataset.selfId);
          }
        }
      }
    }
    updateCards();
    if (previousWrapper instanceof HTMLElement && addedReplies.length) {
      const thread = previousWrapper.closest(".vcards > .vcard")
        ?.querySelector(":scope > .vh > .comment-thread");
      if (thread) setRepliesExpanded(thread, true);
    }
  });
  threads.observe(list, { childList: true, subtree: true });

  const selector = ".cancel-reply, .vemoji-btn, .vpreview-btn";
  const enableKeys = (el: HTMLElement) => {
    el.setAttribute("role", "button");
    el.tabIndex = 0;
  };
  mount.querySelectorAll<HTMLElement>(selector).forEach(enableKeys);
  mount.addEventListener("keydown", event => {
    if (!(event.target instanceof HTMLElement) || !event.target.matches(`.vat, ${selector}`)) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.target.click();
    }
  });
  Solitude.onPageCleanup?.(() => {
    counter.disconnect();
    threads.disconnect();
    badge.remove();
  });
  return (records: ValineRecord[], serverTotal: number) => {
    if (!mount.isConnected) return;
    if (Number.isFinite(serverTotal)) total = serverTotal;
    for (const record of records) {
      if (record.objectId && record.rid) parents.set(record.objectId, record.pid || record.rid);
    }
    updateCards();
  };
};

const mountValine = async (mount: HTMLElement) => {
  if (mount.dataset.initialized === "true") return;
  mount.dataset.initialized = "true";
  try {
    await Solitude.loadScript(Solitude.config.cdn.valine);
    if (!mount.isConnected) return;
    const Valine = (window as any).Valine;
    if (typeof Valine !== "function") throw new Error("Valine is unavailable");
    const config = valineConfig();
    let updateParents: ReturnType<typeof styleValineThreads>;
    const instance = new Valine({
      ...(config.style ? { placeholder: commentText("placeholder", "Write a comment…") } : {}),
      ...(config.option || {}),
      ...(config.style && {
        onCommentSubmitted: (...args: unknown[]) => {
          if (typeof config.option?.onCommentSubmitted === "function") config.option.onCommentSubmitted(...args);
          void fetchPageComments(location.pathname).then(({ records, total }) => updateParents?.(records, total)).catch(() => {});
        },
      }),
      el: "#vcomment",
      appId: config.appId,
      appKey: config.appKey,
      serverURLs: config.serverURLs,
      avatar: config.avatar,
      visitor: Boolean(config.visitor),
      path: location.pathname,
    });
    // Valine replaces the mount element's class name while rendering. Restore
    // the theme opt-in afterwards so the Hugo output matches the Hexo styles.
    mount.classList.toggle("valine-theme-style", Boolean(config.style));
    if (config.style) {
      styleValineComposer(mount);
    }
    updateParents = config.style ? styleValineThreads(mount) : undefined;
    Solitude.lightbox?.(
      document.querySelectorAll("#vcomment .vcontent img:not(.vemoji)")
    );
    Solitude.owoBig?.({ body: "#vcomment .vwrap", item: ".vemojis i" });
    Solitude.onPageCleanup?.(() => instance?.destroy?.());
    await initializeValineEffects(updateParents);
  } catch {
    mount.dataset.initialized = "false";
    setStatus(mount, commentText("error", "Unable to load comments"), "error");
  }
};

const initializeValine = () => {
  const mount = document.getElementById("vcomment");
  if (!mount) return;
  let anchorObserver: MutationObserver | undefined;
  let timeout: number | undefined;
  const stopLooking = () => {
    anchorObserver?.disconnect();
    window.clearTimeout(timeout);
  };
  const followComment = () => {
    stopLooking();
    mount.querySelector("[data-comment-target]")?.removeAttribute("data-comment-target");
    const id = location.hash.slice(1);
    if (!valineObjectId.test(id)) return;

    let loadedRoots = -1;
    const locate = () => {
      const target = document.getElementById(id);
      if (target?.matches(".vcard") && mount.contains(target)) {
        stopLooking();
        if (target.matches(".comment-thread > .vcard ~ .vcard")) {
          setRepliesExpanded(target.parentElement!, true);
        }
        target.setAttribute("data-comment-target", "");
        target.scrollIntoView({ block: "start" });
        return true;
      }
      // Valine loads replies asynchronously and exposes paging through this button.
      const more = mount.querySelector<HTMLButtonElement>(".vpage .vmore");
      const roots = mount.querySelectorAll(".vcards > .vcard").length;
      if (more?.getClientRects().length && roots > loadedRoots) {
        loadedRoots = roots;
        more.click();
      }
      return false;
    };

    if (locate()) return;
    document.getElementById("post-comment")?.scrollIntoView();
    anchorObserver = new MutationObserver(locate);
    anchorObserver.observe(mount, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    timeout = window.setTimeout(stopLooking, 30000);
    void mountValine(mount);
  };
  window.addEventListener("hashchange", followComment);
  Solitude.onPageCleanup?.(() => {
    stopLooking();
    window.removeEventListener("hashchange", followComment);
  });
  followComment();
  if (!Solitude.config.comment?.lazyload || !("IntersectionObserver" in window)) {
    void mountValine(mount);
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      void mountValine(mount);
    },
    { rootMargin: "200px 0px" }
  );
  observer.observe(mount);
  Solitude.onPageCleanup?.(() => observer.disconnect());
};

const observeProviderComments = (mount: Element, selector: string) => {
  mount.querySelectorAll(providerThreads).forEach(updateReplyDisclosure);
  mount.querySelectorAll(selector).forEach(applyCommentTagIcon);
  const observer = new MutationObserver(changes => {
    const tags = new Set<Element>();
    const threads = new Set<Element>();
    for (const change of changes) {
      const target = change.target instanceof Element ? change.target : change.target.parentElement;
      if (target?.matches(selector)) tags.add(target);
      if (target?.matches(providerThreads)) threads.add(target);
      for (const node of change.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(providerThreads)) threads.add(node);
        node.querySelectorAll(providerThreads).forEach(thread => threads.add(thread));
        if (node.matches(selector)) tags.add(node);
        node.querySelectorAll(selector).forEach(tag => tags.add(tag));
      }
    }
    tags.forEach(applyCommentTagIcon);
    threads.forEach(updateReplyDisclosure);
  });
  observer.observe(mount, { childList: true, subtree: true, characterData: true });
  const revealTarget = () => {
    const target = mount.querySelector(":target");
    if (!target) return;
    let thread = target.closest("[data-replies-folded]");
    let revealed = false;
    while (thread && mount.contains(thread)) {
      if (Array.from(thread.querySelectorAll(replyCards)).slice(1).some(reply => reply.contains(target))) {
        setRepliesExpanded(thread, true);
        revealed = true;
      }
      thread = thread.parentElement?.closest("[data-replies-folded]") ?? null;
    }
    if (revealed) target.scrollIntoView({ block: "nearest" });
  };
  window.addEventListener("hashchange", revealTarget);
  Solitude.onPageCleanup?.(() => {
    observer.disconnect();
    window.removeEventListener("hashchange", revealTarget);
  });
};

const syncGiscusTheme = (mount: Element) => {
  const sync = () => {
    const frame = mount.querySelector<HTMLIFrameElement>(".giscus-frame");
    const mode = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const theme = Solitude.config.giscus?.theme?.[mode] || mode;
    frame?.contentWindow?.postMessage({ giscus: { setConfig: { theme } } }, "https://giscus.app");
  };
  sync();
  mount.addEventListener("load", sync, true);
  document.addEventListener("solitude:themeChange", sync);
  Solitude.onPageCleanup?.(() => {
    mount.removeEventListener("load", sync, true);
    document.removeEventListener("solitude:themeChange", sync);
  });
};

const initializeOtherProviders = async (enabled: CommentProvider[]) => {
  const cdn = Solitude.config.cdn || {};
  if (enabled.includes("twikoo") && document.getElementById("twikoo")) {
    await Solitude.loadScript(cdn.twikoo);
    await (window as any).twikoo?.init?.({
      el: "#twikoo",
      ...Solitude.config.twikoo,
    });
  }
  if (enabled.includes("waline") && document.getElementById("waline-wrap")) {
    if (cdn.waline_css) await Solitude.loadStyle(cdn.waline_css);
    await Solitude.loadScript(cdn.waline);
    (window as any).Waline?.init?.({
      el: "#waline-wrap",
      ...Solitude.config.waline,
    });
  }
  if (enabled.includes("artalk") && document.getElementById("artalk-wrap")) {
    if (cdn.artalk_css) await Solitude.loadStyle(cdn.artalk_css);
    await Solitude.loadScript(cdn.artalk);
    (window as any).Artalk?.init?.({
      flatMode: false,
      el: "#artalk-wrap",
      ...Solitude.config.artalk,
    });
  }
};

const initializeComments = () => {
  const enabled = providers();
  if (!enabled.length) return;
  if (enabled.includes("valine")) {
    if (valineReady()) {
      renderSummary = createValineEmojiRenderer(valineConfig().option);
      void initializeMessageBarrage().catch(() => {});
      void renderPostCardParticipants();
      void renderAggregateSurfaces();
      void renderAggregateCount();
      initializeValine();
    } else {
      document
        .querySelectorAll(
          "#vcomment, .recent-comments-list, .card-recent-comment .aside-list, .console_recentcomments"
        )
        .forEach((container) => {
          setStatus(
            container,
            commentText("error", "Unable to load comments"),
            "error"
          );
          if (container.matches(".card-recent-comment .aside-list")) {
            container.setAttribute("aria-busy", "false");
          }
        });
    }
  }
  const section = document.getElementById("post-comment");
  if (section) {
    const giscus = section.querySelector(".giscus-comment");
    if (giscus) syncGiscusTheme(giscus);
    section.querySelectorAll(".comment-item:has(> #twikoo), #waline-wrap, #artalk-wrap").forEach(mount => {
      observeProviderComments(mount, ".comment-theme :is(.tk-extra > .tk-extra-text, .wl-meta > .wl-browser, .wl-meta > .wl-os, .atk-ua-wrap > .atk-ua)");
    });
  }
  void initializeOtherProviders(enabled);
};

document.addEventListener("solitude:ready", initializeComments);
document.addEventListener("solitude:afterNavigate", initializeComments);
