/**
 * The admin panel's view of the site. The panel shows these real pages in a frame as a
 * mock of the draft, and this script is how it reaches into them: it lays the panel's
 * unpublished changes over the page (colors, site text, game order, cards) and adds the
 * editing controls (drag to reorder, edit, delete, a card to add a game, pencils).
 *
 * It does nothing on its own. It wakes only inside a frame, and only for messages from
 * the panel's own origins (PANEL_ORIGINS), since anyone can frame a public page. Every
 * change it makes goes in as text, never as HTML from a message, and what it sends back
 * is only which control was used and on which game, so a page with this script is no
 * different to a visitor and gives nothing to a site that frames it.
 *
 * Messages, all { type, ... }:
 *   site -> panel  site:hello    a page loaded in the frame (path)
 *                  site:edit    the pencil on a game (slug) or on a part of the site (field,
 *                               the element's data-edit-site)
 *                  site:new     the card that adds a game
 *                  site:open    a link to a game's post (slug). The panel shows the post with
 *                               its saved changes, which the site's own dialog can't have
 *                  site:delete  the delete button on a game (slug)
 *                  site:reorder a card dropped somewhere else (order: every slug)
 *   panel -> site  panel:state  what to show (see State)
 */

const PANEL_ORIGINS = ['https://egito-admin.github.io', 'http://localhost:5173'];

interface GameState {
  /** Plain text, lines separated by \n where the title has <br>. */
  title?: string;
  blurb?: string;
  /** A picture to show instead of the built cover, for one replaced but not published. */
  cover?: string;
}

interface State {
  /** CSS custom properties, like '--color-bg': '#151515'. */
  theme?: Record<string, string>;
  /** Text for the elements marked data-edit-site, by field. */
  site?: Record<string, string>;
  games?: Record<string, GameState>;
  /** Every game in its order. A card missing from it is deleted, and a game with no card is new. */
  order?: string[];
  /** Which controls this person's role may use. */
  can?: { games: boolean; site: boolean };
  /** What to outline as changed, for the panel's before and after screen, in that side's color. */
  changed?: { fields?: string[]; games?: string[]; tone: 'gone' | 'new' };
}

let panel: string | null = null;

const send = (message: Record<string, unknown>) => {
  if (panel) window.parent.postMessage(message, panel);
};

/** Text with line breaks as <br>, built from text nodes, so nothing in it can be markup. */
function setLines(element: Element, text: string) {
  element.replaceChildren(...text.split('\n').flatMap((line, index) => (index ? [document.createElement('br'), document.createTextNode(line)] : [document.createTextNode(line)])));
}

const grid = () => document.querySelector<HTMLElement>('[data-portfolio-grid]');
const cards = () => [...document.querySelectorAll<HTMLElement>('[data-edit-game]')];
const itemOf = (card: HTMLElement) => card.closest('li') as HTMLElement;
/** The list item of a game's card under an element, or null. */
const gameItemOf = (element: Element | null) => {
  const item = element?.closest?.('li');
  return item?.querySelector('[data-edit-game]') ? (item as HTMLElement) : null;
};

/** The card at the end of the grid that adds a game. */
function addCard(): HTMLElement {
  let item = document.querySelector<HTMLElement>('li[data-panel-add]');
  if (!item) {
    item = document.createElement('li');
    item.dataset.panelAdd = '';
    // The grid's own rules are scoped to its items by Astro's data-astro-cid attribute.
    const sample = cards()[0] && itemOf(cards()[0]);
    for (const attribute of sample?.attributes ?? []) if (attribute.name.startsWith('data-astro-cid')) item.setAttribute(attribute.name, attribute.value);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'panel-add';
    button.textContent = '+ New game';
    button.addEventListener('click', () => send({ type: 'site:new' }));
    item.append(button);
  }
  return item;
}

/** A card for a game that has none yet: a copy of the first, stripped to cover, name and line. */
function newCard(slug: string): HTMLElement | null {
  const template = cards()[0];
  if (!template) return null;
  const item = itemOf(template).cloneNode(true) as HTMLElement;
  const card = item.querySelector<HTMLElement>('[data-edit-game]')!;
  card.dataset.editGame = slug;
  card.dataset.newGame = '';
  for (const extra of card.querySelectorAll('.eyebrow, .genres, video, :scope > :not(.clickable)')) extra.remove();
  const link = card.querySelector<HTMLAnchorElement>('[data-edit="title"]');
  if (link) {
    link.href = '#';
    link.dataset.game = slug;
  }
  grid()?.append(item);
  return card;
}

function applyGames(state: State) {
  const order = state.order;
  if (order) {
    for (const slug of order) if (!cards().some((card) => card.dataset.editGame === slug)) newCard(slug);
    const list = grid();
    for (const slug of order) {
      const card = cards().find((each) => each.dataset.editGame === slug);
      if (card && list) list.append(itemOf(card));
    }
    for (const card of cards()) itemOf(card).toggleAttribute('data-deleted', !order.includes(card.dataset.editGame!));
    if (list && state.can?.games) list.append(addCard());
    else document.querySelector('li[data-panel-add]')?.remove();
  }
  for (const [slug, game] of Object.entries(state.games ?? {})) {
    const card = cards().find((each) => each.dataset.editGame === slug);
    if (!card) continue;
    const title = card.querySelector('[data-edit="title"]');
    if (title && game.title !== undefined) setLines(title, game.title);
    const blurb = card.querySelector('[data-edit="blurb"]');
    if (blurb && game.blurb !== undefined) blurb.textContent = game.blurb;
    const image = card.querySelector<HTMLImageElement>('[data-edit="cover"] img');
    if (image && game.cover) {
      image.removeAttribute('srcset');
      image.removeAttribute('sizes');
      image.src = game.cover;
    }
  }
}

function apply(state: State) {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(state.theme ?? {})) {
    // A variable and a value, never a rule: anything that could close it is left out.
    if (/^--color-[a-z-]+$/.test(name) && !/[;{}<]/.test(value)) root.style.setProperty(name, value);
  }
  for (const [field, text] of Object.entries(state.site ?? {})) {
    for (const element of document.querySelectorAll(`[data-edit-site="${CSS.escape(field)}"]`)) {
      const target = element.querySelector('[data-edit-text]') ?? element;
      target.textContent = text;
      if (field === 'email' && target instanceof HTMLAnchorElement) target.href = `mailto:${text}`;
    }
  }
  applyGames(state);
  for (const marked of document.querySelectorAll('[data-panel-changed]')) marked.removeAttribute('data-panel-changed');
  const tone = state.changed?.tone === 'gone' ? 'gone' : 'new';
  for (const field of state.changed?.fields ?? []) {
    for (const element of document.querySelectorAll(`[data-edit-site="${CSS.escape(field)}"]`)) element.setAttribute('data-panel-changed', tone);
  }
  for (const slug of state.changed?.games ?? []) {
    const card = cards().find((each) => each.dataset.editGame === slug);
    if (card) itemOf(card).setAttribute('data-panel-changed', tone);
  }
  root.toggleAttribute('data-panel-games', Boolean(state.can?.games));
  root.toggleAttribute('data-panel-site', Boolean(state.can?.site));
}

/** The slugs of the cards still shown, in the order they now sit. */
const shownOrder = () => cards().filter((card) => !itemOf(card).hasAttribute('data-deleted')).map((card) => card.dataset.editGame!);

function addControls() {
  for (const card of cards()) {
    if (card.querySelector('.panel-tools')) continue;
    const slug = () => card.dataset.editGame!;
    const tools = document.createElement('div');
    tools.className = 'panel-tools';
    const button = (label: string, title: string, onClick: () => void) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = label;
      element.title = title;
      element.setAttribute('aria-label', title);
      element.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        onClick();
      });
      return element;
    };
    tools.append(
      button('✎', 'Edit this game', () => send({ type: 'site:edit', slug: slug() })),
      button('✕', 'Delete this game', () => send({ type: 'site:delete', slug: slug() })),
    );
    card.append(tools);

    // Dragging is wireDragging's. The links and pictures inside a card would otherwise
    // be dragged on their own by the browser, as a link or a file.
    for (const inner of itemOf(card).querySelectorAll<HTMLElement>('a, img')) inner.draggable = false;
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-edit-site]')) {
    // Its own pencil only: the social links hold the CV's.
    if (element.querySelector(':scope > .panel-pencil')) continue;
    const field = element.dataset.editSite!;
    const pencil = document.createElement('button');
    pencil.type = 'button';
    pencil.className = field === 'hero' ? 'panel-pencil for-games' : 'panel-pencil';
    pencil.textContent = '✎';
    pencil.title = PENCIL_TITLES[field] ?? 'Edit the site text';
    pencil.setAttribute('aria-label', pencil.title);
    pencil.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      send({ type: 'site:edit', field: element.dataset.editSite });
    });
    element.append(pencil);
  }
}

/** What a pencil says, for the parts of the site that aren't text. The hero's games are any member's to pick, like the order. */
const PENCIL_TITLES: Record<string, string> = {
  banner: 'Change the header background',
  hero: 'Choose the games in the hero',
  social: 'Edit the links',
  cvs: 'Replace the CVs',
};

/** The game a link leads to: a card's, or any link to /games/<slug>/. */
function gameOfLink(link: HTMLAnchorElement): string | null {
  if (link.dataset.game) return link.dataset.game;
  const url = new URL(link.href, location.href);
  return url.origin === location.origin ? (/^\/games\/([a-z0-9-]+)\/?$/.exec(url.pathname)?.[1] ?? null) : null;
}

/**
 * A click on a game opens it in the panel instead of the site's dialog or page, which
 * only have the post as it was built. Listening on the window in the capture phase runs
 * before the site's own handler on the document (modal.ts), which then never sees it.
 */
function wireOpening() {
  window.addEventListener(
    'click',
    (event) => {
      const link = (event.target as HTMLElement | null)?.closest?.<HTMLAnchorElement>('a[href]');
      const slug = link && gameOfLink(link);
      if (!slug || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      event.stopPropagation();
      send({ type: 'site:open', slug });
    },
    true,
  );
}

/** How far a mouse moves with the button down before it's a drag rather than a click, in pixels. */
const DRAG_DISTANCE = 6;
/** How long a finger rests on a card before it picks the card up. Moving sooner scrolls the page, as usual. */
const TOUCH_HOLD = 350;
/** How close to the top or bottom of the window a dragged card scrolls the page, in pixels. Touch can't scroll while it drags. */
const EDGE = 70;

/**
 * Moving cards, with pointer events, so a mouse, a pen and a finger all work. The card
 * moves through the grid as it's dragged, and dropping it sends the new order.
 */
function wireDragging() {
  let pressed: { item: HTMLElement; id: number; x: number; y: number; timer: number } | null = null;
  let dragged: HTMLElement | null = null;
  let pointerY = 0;
  /** A drag ends with a click on whatever was under it, which mustn't open the game. */
  let swallowClick = false;

  const stopPress = () => {
    if (pressed) window.clearTimeout(pressed.timer);
    pressed = null;
  };

  const start = () => {
    if (!pressed) return;
    dragged = pressed.item;
    dragged.dataset.dragging = '';
    document.documentElement.dataset.panelDragging = '';
    window.clearTimeout(pressed.timer);
    requestAnimationFrame(edgeScroll);
  };

  const moveTo = (x: number, y: number) => {
    const over = gameItemOf(document.elementFromPoint(x, y));
    if (!dragged || !over || over === dragged) return;
    const box = over.getBoundingClientRect();
    const after = y > box.top + box.height / 2 || (Math.abs(y - (box.top + box.height / 2)) < box.height / 4 && x > box.left + box.width / 2);
    over.parentElement?.insertBefore(dragged, after ? over.nextSibling : over);
  };

  const edgeScroll = () => {
    if (!dragged) return;
    if (pointerY < EDGE) window.scrollBy(0, -12);
    else if (pointerY > window.innerHeight - EDGE) window.scrollBy(0, 12);
    requestAnimationFrame(edgeScroll);
  };

  const finish = (cancelled: boolean) => {
    stopPress();
    if (!dragged) return;
    delete dragged.dataset.dragging;
    delete document.documentElement.dataset.panelDragging;
    dragged = null;
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false), 0);
    if (!cancelled) send({ type: 'site:reorder', order: shownOrder() });
  };

  document.addEventListener('pointerdown', (event) => {
    if (!document.documentElement.hasAttribute('data-panel-games') || !event.isPrimary || event.button !== 0) return;
    const item = gameItemOf(event.target as Element);
    if (!item || (event.target as Element).closest('.panel-tools')) return;
    stopPress();
    pressed = { item, id: event.pointerId, x: event.clientX, y: event.clientY, timer: event.pointerType === 'touch' ? window.setTimeout(start, TOUCH_HOLD) : 0 };
    pointerY = event.clientY;
  });
  document.addEventListener('pointermove', (event) => {
    if (!pressed || event.pointerId !== pressed.id) return;
    pointerY = event.clientY;
    if (dragged) return moveTo(event.clientX, event.clientY);
    const distance = Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y);
    // A finger that moves before the hold is up is scrolling, so it lets the card go.
    if (event.pointerType === 'touch') {
      if (distance > DRAG_DISTANCE) stopPress();
    } else if (distance > DRAG_DISTANCE) start();
  });
  document.addEventListener('pointerup', (event) => {
    if (pressed?.id === event.pointerId || dragged) finish(false);
  });
  document.addEventListener('pointercancel', () => finish(true));
  // Once a card is held, the finger moves it instead of scrolling the page.
  document.addEventListener(
    'touchmove',
    (event) => {
      if (!dragged) return;
      event.preventDefault();
      const touch = event.touches[0];
      if (touch) moveTo(touch.clientX, touch.clientY);
    },
    { passive: false },
  );
  // A long press would otherwise open the phone's menu for the picture or link.
  document.addEventListener('contextmenu', (event) => {
    if (pressed || dragged) event.preventDefault();
  });
  window.addEventListener(
    'click',
    (event) => {
      if (!swallowClick) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}

/** The look of everything this script adds, and the DRAFT mark behind the page. */
function addStyles() {
  const mark = encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><text x="110" y="120" text-anchor="middle" transform="rotate(-45 110 110)" font-family="Montserrat, Arial, sans-serif" font-weight="700" font-size="30" fill="rgba(255,255,255,0.07)">DRAFT</text></svg>',
  );
  const style = document.createElement('style');
  style.textContent = `
    /* On the page's own background, so the cards, the hero and everything else sit over it. */
    html[data-panel] body { background-image: url("data:image/svg+xml,${mark}"); background-attachment: fixed; }
    li[data-deleted] { display: none !important; }
    .panel-tools { display: none; position: absolute; top: 8px; right: 8px; z-index: 5; gap: 6px; }
    html[data-panel-games] .panel-tools { display: flex; }
    html[data-panel-games] li:has([data-edit-game]) { cursor: grab; -webkit-touch-callout: none; }
    html[data-panel-dragging], html[data-panel-dragging] * { cursor: grabbing !important; user-select: none; }
    li[data-dragging] { pointer-events: none; }
    li[data-panel-add] { display: flex; }
    .panel-add { flex: 1; min-height: 12rem; border: 2px dashed #78a9ff; border-radius: 12px; background: rgb(120 169 255 / 0.06); color: #cfe0ff; font: 600 1.1rem system-ui, sans-serif; cursor: pointer; }
    .panel-add:hover { background: rgb(120 169 255 / 0.16); }
    .panel-tools button, .panel-pencil { width: 32px; height: 32px; border: 1px solid #78a9ff; border-radius: 6px; background: rgb(18 18 18 / 0.85); color: #cfe0ff; font: 16px/1 system-ui, sans-serif; cursor: pointer; }
    .panel-tools button:hover, .panel-pencil:hover { background: #78a9ff; color: #0b1a33; }
    li[data-dragging] { opacity: 0.4; }
    [data-edit-game] { position: relative; }
    [data-new-game] { outline: 2px dashed #78a9ff; outline-offset: 4px; }
    .panel-pencil { display: none; margin-left: 8px; width: 26px; height: 26px; font-size: 13px; vertical-align: middle; }
    html[data-panel-site] .panel-pencil, html[data-panel-games] .panel-pencil.for-games { display: inline-block; }
    [data-edit-corner] > .panel-pencil { position: absolute; top: 5rem; right: 1rem; z-index: 5; width: 32px; height: 32px; font-size: 16px; }
    [data-panel-changed] { outline: 3px solid #42be65; outline-offset: 4px; border-radius: 6px; }
    [data-panel-changed="gone"] { outline-color: #ff6b6b; }
  `;
  document.head.append(style);
}

function activate(origin: string) {
  panel = origin;
  document.documentElement.dataset.panel = '';
  addStyles();
  addControls();
  wireDragging();
  wireOpening();
}

if (window.parent !== window) {
  window.addEventListener('message', (event) => {
    if (!PANEL_ORIGINS.includes(event.origin) || event.source !== window.parent) return;
    const message = event.data as { type?: string; state?: State };
    if (message?.type !== 'panel:state' || !message.state) return;
    if (!panel) activate(event.origin);
    apply(message.state);
    // New cards get their controls once they exist.
    addControls();
  });
  // Ask for the panel's state. The page's path is all it says: nothing a framing site
  // couldn't read from the frame's address already.
  window.parent.postMessage({ type: 'site:hello', path: location.pathname }, '*');
}

export {};
