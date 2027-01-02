// A small stand-in for OpenRCT2 that runs the built plugin. It only models what the plugin relies
// on, following the game's source. It can't replace trying things in the real game.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const bundle = readFileSync(
  process.env.FORESTFORGE_BUNDLE ?? new URL("../dist/test/ForestForge.js", import.meta.url), "utf8");

export const mapSize = 20;
export const defaultColour = 26; // The primary colour of a SceneryDesc, unless set
const gridlinesFlag = 1 << 7;
const cheatNames = { 1: "disableClearanceChecks", 2: "disableSupportLimits" };

const objects = [
  { identifier: "test.scenery_small.full", flags: 1 << 0, height: 64 },
  { identifier: "test.scenery_small.quarter", flags: 0, height: 24 },
  { identifier: "test.scenery_small.colourable", flags: 1 << 10, height: 24 },
  { identifier: "test.scenery_small.two_colours", flags: 1 << 10 | 1 << 19, height: 24 },
  { identifier: "test.scenery_small.three_colours", flags: 1 << 10 | 1 << 19 | 1 << 29, height: 24 },
  { identifier: "test.scenery_small.only_tertiary", flags: 1 << 29, height: 24 },
  { identifier: "test.scenery_small.tall", flags: 1 << 0, height: 140 },
  { identifier: "test.scenery_small.fountain", flags: 1 << 0 | 1 << 7, height: 24 }
].map((object, index) => ({ ...object, index, baseImageId: 1000 + index * 100, name: object.identifier.split(".").pop() }));
export const [full, quarter, colourable, twoColours, threeColours, onlyTertiary, tall, fountain] = objects;

export function sceneryDesc(object, { weight = 1, primaryColour = defaultColour, verticalOffset = 0, secondaryColour = 0, tertiaryColour = 0 } = {}) {
  return { identifier: object.identifier, weight, primaryColour, secondaryColour, tertiaryColour, verticalOffset };
}

/** A stored custom palette. */
export function palette(name, ...descs) {
  return { name, type: 1, objects: descs };
}

// Sorts before the built-in palettes, so it is selected when the plugin starts.
export const defaultPalette = palette("AAA", sceneryDesc(full), sceneryDesc(quarter));

export class Game {
  // Outcomes
  placed = [];
  refusedPlacements = 0;
  removed = [];
  failedRemovals = 0;
  refusedActions = [];
  errors = [];
  sent = []; // Actions a client has sent to the server

  // Game state
  cheats = { disableClearanceChecks: false, disableSupportLimits: false };
  isPaused = false;
  canBuildWhilePaused = false; // The "Build while paused" cheat
  seed = 12345;
  images = {}; // The size and offset of images by id, where they matter

  #storage;
  #tiles = new Map();
  #tileGeneration = 0;
  #queue = [];
  #actions = {};
  #isMutable = false;
  #isUpdating = false;
  #windows = [];

  /**
   * @param mode The network mode: "none", "server" or "client".
   * @param groups The permissions of each player by id.
   * @param settings The stored settings.
   */
  constructor({ mode = "none", playerId = 0, permissions = { 0: ["scenery"] }, headless = false, palettes = [defaultPalette], settings } = {}) {
    this.mode = mode;
    this.playerId = playerId;
    this.#storage = structuredClone({ "ForestForge.palettes": palettes, "ForestForge.settings": settings });
    this.availableObjects = objects;
    const game = this;

    const globals = {
      console: { log() { } },
      registerPlugin: plugin => { this.plugin = plugin; },
      cheats: Object.defineProperties({ get buildInPauseMode() { return game.canBuildWhilePaused; } }, Object.fromEntries(Object.keys(this.cheats).map(name => [name, {
        get: () => this.cheats[name],
        set: value => {
          this.#requireMutable();
          this.cheats[name] = value;
        }
      }]))),
      map: {
        size: { x: mapSize, y: mapSize },
        getTile: (x, y) => ({ get elements() { return game.#elementReferences(x, y); } })
      },
      objectManager: {
        getAllObjects: () => this.availableObjects,
        getObject: (_, index) => this.availableObjects[index]
      },
      network: {
        mode,
        currentPlayer: { id: playerId },
        getPlayer: id => ({ id, group: id }),
        getGroup: id => ({ id, permissions: permissions[id] ?? [] })
      },
      context: {
        get paused() { return game.isPaused; },
        sharedStorage: {
          get: (key, fallback) => structuredClone(this.#storage[key]) ?? fallback,
          set: (key, value) => { this.#storage[key] = structuredClone(value); }
        },
        getIcon: () => 1,
        getRandom: (min, max) => {
          this.#requireMutable();
          this.seed = (this.seed * 1103515245 + 12345) % 2147483648;
          return min + Math.floor(this.seed / 2147483648 * (max - min));
        },
        registerAction: (name, query, execute) => { this.#actions[name] = { query, execute }; },
        queryAction: (name, args, callback) => {
          assert.ok(["smallsceneryplace", "smallsceneryremove"].includes(name), name);
          const isAllowed = this.#canBuild() && (name === "smallsceneryplace" ? this.#canPlace() : this.#findScenery(args) !== -1);
          this.#runScript(false, () => callback({ error: isAllowed ? 0 : 9 }));
        },
        executeAction: (name, args) => this.#executeAction({ name, args: structuredClone(args), player: playerId })
      }
    };
    if (!headless)
      globals.ui = this.ui = this.#createUi();

    vm.runInNewContext(bundle, globals);
    this.plugin.main();
  }

  // ---- Map ----

  /** The surface element of a tile, to set up the land. */
  surface(x, y) {
    return this.#elements(x, y)[0];
  }

  /** Changes every surface on the map. */
  setLand(describe) {
    for (let x = 0; x < mapSize; x++) {
      for (let y = 0; y < mapSize; y++) {
        const surface = this.surface(x, y);
        Object.assign(surface, describe(x, y));
        surface.baseZ = surface.baseHeight * 8;
      }
    }
    return this;
  }

  /** The scenery on a tile, or on the whole map. */
  scenery(x, y) {
    const tiles = x === undefined ? [...this.#tiles.values()] : [this.#elements(x, y)];
    return tiles.flat().filter(e => e.type === "small_scenery");
  }

  addElement(x, y, element) {
    this.#elements(x, y).push({ isGhost: false, ...element });
  }

  #elements(x, y) {
    const key = `${x},${y}`;
    if (!this.#tiles.has(key))
      this.#tiles.set(key, [{ type: "surface", baseHeight: 14, baseZ: 112, slope: 0, waterHeight: 0, isGhost: false }]);
    return this.#tiles.get(key);
  }

  // The game gives plugins pointers to tile elements, and inserting an element moves them in memory.
  // Reading an older reference after that can crash the game, so here it throws.
  #elementReferences(x, y) {
    const generation = this.#tileGeneration;
    return this.#elements(x, y).map(element => new Proxy(element, {
      get: (target, property) => {
        assert.equal(this.#tileGeneration, generation, `read of a stale tile element (${String(property)})`);
        return target[property];
      }
    }));
  }

  // ---- Game actions ----

  #requireMutable() {
    if (this.mode !== "none" && !this.#isMutable)
      throw new Error("Game state is not mutable in this context.");
  }

  #runScript(isMutable, callback) {
    const previous = this.#isMutable;
    this.#isMutable = isMutable;
    try {
      return callback();
    } finally {
      this.#isMutable = previous;
    }
  }

  // Follows ExecuteInternal in GameActionRunner.cpp
  #executeAction(action) {
    if (this.mode === "client")
      this.sent.push(action);
    else if (this.mode === "server" || !this.#isUpdating)
      this.#queue.push(action);
    else
      this.#run(action);
  }

  // While paused, the game still runs custom actions and cheat changes, but refuses to build
  #canBuild() {
    return !this.isPaused || this.canBuildWhilePaused;
  }

  #canPlace() {
    return this.cheats.disableClearanceChecks && this.cheats.disableSupportLimits;
  }

  #findScenery({ x, y, z, object, quadrant }) {
    return this.#elements(x / 32, y / 32).findIndex(e => e.type === "small_scenery"
      && e.baseZ === z && e.object === object && e.quadrant === quadrant);
  }

  /** @returns Whether the action succeeded. */
  #run({ name, args, player }) {
    if (name === "cheatset") {
      this.cheats[cheatNames[args.type]] = args.param1 !== 0;
      return true;
    }
    if (name === "smallsceneryplace") {
      if (!this.#canBuild() || !this.#canPlace()) {
        this.refusedPlacements++;
        return false;
      }
      this.#tileGeneration++;
      this.placed.push(args);
      const [x, y] = [args.x / 32, args.y / 32];
      const { baseZ: landZ, slope } = this.surface(x, y);
      const position = objects[args.object].flags & 1 ? [16, 16] : quadrantCentres[args.quadrant];
      const baseZ = args.z || Math.floor(tileElementHeight(landZ, slope, ...position) / 8) * 8;
      this.addElement(x, y, {
        type: "small_scenery",
        object: args.object,
        quadrant: args.quadrant,
        primaryColour: args.primaryColour,
        secondaryColour: args.secondaryColour,
        tertiaryColour: args.tertiaryColour,
        baseZ,
        baseHeight: baseZ / 8
      });
      return true;
    }
    if (name === "smallsceneryremove") {
      const index = this.#findScenery(args);
      if (!this.#canBuild() || index === -1) {
        this.failedRemovals++;
        return false;
      }
      this.#tileGeneration++;
      this.#elements(args.x / 32, args.y / 32).splice(index, 1);
      this.removed.push(args);
      return true;
    }

    const { query, execute } = this.#actions[name];
    const event = { action: name, args, player };
    const result = this.#runScript(false, () => query(event));
    if (result.error) {
      this.refusedActions.push(result.errorMessage);
      return false;
    }
    this.#runScript(true, () => execute(event));
    return true;
  }

  /** Adds actions received over the network. */
  receive(actions) {
    this.#queue.push(...structuredClone(actions));
  }

  /**
   * Runs the queued actions. While paused, the game does this outside of its normal update.
   * @returns The actions a server would relay to its clients.
   */
  tick() {
    const relayed = [];
    this.#isUpdating = !this.isPaused;
    try {
      while (this.#queue.length > 0) {
        const action = this.#queue.shift();
        if (this.#run(action))
          relayed.push(action);
      }
    } finally {
      this.#isUpdating = false;
    }
    return relayed;
  }

  // ---- User interface ----

  #createUi() {
    const ui = {
      width: 1000,
      height: 800,
      mainViewport: { visibilityFlags: 0 },
      tileSelection: { tiles: [] },
      tool: null,
      showTextInput: desc => { this.textInput = desc; },
      registerMenuItem: (_, callback) => { this.openPlugin = callback; },
      showError: (_, message) => { this.errors.push(message); },
      activateTool: desc => {
        ui.tool?.cancel();
        this.#tool = desc;
        ui.tool = {
          id: desc.id,
          cancel: () => {
            ui.tool = null;
            desc.onFinish?.();
          }
        };
      },
      openWindow: desc => {
        const allWidgets = [...(desc.widgets ?? []), ...(desc.tabs ?? []).flatMap(t => t.widgets ?? [])];
        allWidgets.filter(w => w.type === "custom").forEach(redrawWhenSet);
        const window = Object.defineProperties({
          desc,
          /** The widgets the player can see, so not those on other tabs. */
          get widgets() {
            return [...(desc.widgets ?? []), ...(desc.tabs?.[window.tabIndex].widgets ?? [])];
          },
          tabIndex: 0,
          x: 0,
          y: 0,
          findWidget: name => allWidgets.find(w => w.name === name),
          bringToFront() { },
          close: () => {
            this.#windows = this.#windows.filter(w => w !== window);
            desc.onClose?.();
          }
        }, sizeProperties(desc));
        this.#windows.push(window);
        return window;
      }
    };
    return ui;
  }

  #tool;

  window(title) {
    return this.#windows.find(w => w.desc.title === title);
  }

  get labels() {
    return this.#windows.flatMap(w => w.widgets).filter(w => w.type === "label" && w.text).map(w => w.text);
  }

  /** Runs a frame, in which windows lay out their widgets again if needed. */
  updateWindows() {
    this.#windows.forEach(w => w.desc.onUpdate?.());
  }

  /** What the preview of the selected object shows: the images drawn, with their positions and colours. */
  get preview() {
    const widget = this.window("Forest Forge").widgets.find(w => w.type === "custom");
    if (widget.needsRedraw) {
      widget.needsRedraw = false;
      widget.drawn = [];
      widget.onDraw({
        width: widget.width - 1,
        height: widget.height - 1,
        getImage: id => this.images[id] ?? { width: 20, height: 30, offset: { x: -10, y: -25 } },
        image(id, x, y) {
          widget.drawn.push({ id, x, y, colours: [this.colour, this.secondaryColour, this.tertiaryColour] });
        }
      });
    }
    return widget.drawn;
  }

  /** Finds a widget in the open windows by its text or tooltip. */
  widget(textOrTooltip) {
    const found = this.#windows.flatMap(w => w.widgets).find(w => w.text === textOrTooltip || w.tooltip === textOrTooltip);
    assert.ok(found, `no widget "${textOrTooltip}"`);
    return found;
  }

  click(textOrTooltip) {
    const widget = this.widget(textOrTooltip);
    assert.ok(!widget.isDisabled, `"${textOrTooltip}" is disabled`);
    widget.onClick();
  }

  get hasGridlines() {
    return (this.ui.mainViewport.visibilityFlags & gridlinesFlag) !== 0;
  }

  set hasGridlines(value) {
    this.ui.mainViewport.visibilityFlags = value ? gridlinesFlag : 0;
  }

  /** The highlighted tiles, as "x,y". */
  get selection() {
    return new Set(this.ui.tileSelection.tiles.map(t => `${t.x / 32},${t.y / 32}`));
  }

  /** Presses, moves or releases the mouse. Leave out the tile to point outside of the map. */
  mouse(event, x, y, tileElementIndex = 0) {
    this.#tool[event](x === undefined ? {} : { mapCoords: { x: x * 32, y: y * 32 }, tileElementIndex });
  }

  /** Selects a square of tiles, by default 10 by 10, and clicks Apply. */
  apply({ from = 4, to = 13 } = {}) {
    this.openPlugin();
    this.click("Activate tool");
    for (let x = from; x <= to; x++) {
      for (let y = from; y <= to; y++) {
        this.mouse("onDown", x, y);
        this.mouse("onUp", x, y);
      }
    }
    this.click("Apply");
    return this;
  }

  /**
   * Activates the Sculpt tool, unless it already is.
   * @param mode "Add" or "Remove".
   */
  startSculpting({ mode = "Add", brushSize = 1, density = 10 } = {}) {
    this.openPlugin();
    this.click("Sculpt");
    this.setSpinner(0, brushSize);
    this.setSpinner(1, density);
    this.click(mode);
    if (!this.ui.tool)
      this.click("Activate tool");
    return this;
  }

  /** Drags the mouse along the points. */
  drag(points, { afterMove = () => this.tick() } = {}) {
    points.forEach(([x, y], i) => {
      this.mouse(i === 0 ? "onDown" : "onMove", x, y);
      afterMove();
    });
    this.mouse("onUp", ...points[points.length - 1]);
    return this;
  }

  setSpinner(index, value) {
    const spinner = this.window("Forest Forge").widgets.filter(w => w.type === "spinner")[index];
    while (Number(spinner.text) !== value) {
      const before = spinner.text;
      Number(before) < value ? spinner.onIncrement() : spinner.onDecrement();
      assert.notEqual(spinner.text, before, "spinner reached its limit");
    }
  }

  // ---- Palette editor ----

  openPaletteEditor() {
    this.openPlugin();
    return this.showTab(1);
  }

  showTab(index) {
    const window = this.window("Forest Forge");
    window.tabIndex = index;
    window.desc.onTabChange?.();
    return this;
  }

  get #lists() {
    return this.window("Forest Forge").widgets.filter(w => w.type === "listview");
  }

  get paletteNames() {
    return this.#lists[0].items.map(item => item[0]);
  }

  /** The highlighted row of the palette list and of the object list. */
  get highlightedRows() {
    return this.#lists.map(list => list.selectedCell?.row);
  }

  /** The rows of the selected palette's object list. */
  get objectRows() {
    return this.#lists[1].items;
  }

  selectPalette(name) {
    const row = this.paletteNames.indexOf(name);
    assert.notEqual(row, -1, `no palette "${name}"`);
    this.#lists[0].onClick(row, 0);
  }

  selectObject(index) {
    this.#lists[1].onClick(index, 1);
  }

  /** Confirms the game's text input window. */
  enterName(name) {
    const { callback } = this.textInput;
    this.textInput = undefined;
    callback(name);
  }

  /** Uses the active eyedropper on a new piece of scenery. */
  pick(object, primaryColour = 0, secondaryColour = 0, tertiaryColour = 0) {
    this.addElement(1, 1, { type: "small_scenery", object: object.index, primaryColour, secondaryColour, tertiaryColour });
    this.mouse("onDown", 1, 1, this.#elements(1, 1).length - 1);
  }

  /** The stored palettes. */
  get storage() {
    return this.#storage["ForestForge.palettes"];
  }

  get settings() {
    return this.#storage["ForestForge.settings"];
  }

  /** Starts the game again, with what the plugin has stored. */
  restart() {
    return new Game({ palettes: this.storage, settings: this.settings });
  }

  stored(name) {
    return this.storage.find(p => p.name === name);
  }
}

// The game only draws a widget again after one of these is set
function redrawWhenSet(widget) {
  widget.needsRedraw = true;
  for (const property of ["x", "y", "width", "height", "isDisabled", "isVisible"]) {
    let value = widget[property];
    Object.defineProperty(widget, property, {
      get: () => value,
      set: newValue => {
        value = newValue;
        widget.needsRedraw = true;
      }
    });
  }
}

// Follows WindowSetResize, WindowResizeByDelta and ScWindow.cpp
function sizeProperties(desc) {
  const size = { Width: desc.width, Height: desc.height };
  const min = { Width: desc.minWidth ?? desc.width, Height: desc.minHeight ?? desc.height };
  const max = { Width: desc.maxWidth ?? desc.width, Height: desc.maxHeight ?? desc.height };
  const isResizable = () => min.Width !== max.Width || min.Height !== max.Height;
  const clampSize = (axis, value) => { size[axis] = Math.min(Math.max(value, min[axis]), max[axis]); };
  const setLimits = (axis, a, b) => {
    // Limits in the wrong order are swapped, so raising the minimum above the maximum doesn't work
    min[axis] = Math.min(a, b);
    max[axis] = Math.max(a, b);
    clampSize(axis, size[axis]);
  };
  const properties = { isResizable: { get: isResizable } };
  for (const axis of ["Width", "Height"]) {
    properties[axis.toLowerCase()] = {
      get: () => size[axis],
      set: value => isResizable() ? clampSize(axis, value) : setLimits(axis, value, value)
    };
    properties[`min${axis}`] = { get: () => min[axis], set: value => setLimits(axis, value, max[axis]) };
    properties[`max${axis}`] = { get: () => max[axis], set: value => setLimits(axis, min[axis], value) };
  }
  return properties;
}

export const quadrantCentres = [[8, 8], [8, 24], [24, 24], [24, 8]];

// Copied as literally as possible from TileElementHeight in OpenRCT2 (src/openrct2/world/Map.cpp)
export function tileElementHeight(height, slope, xl, yl) {
  const extraHeight = (slope & 16) >> 4;
  slope &= 15;
  let quad = 0;
  let quadExtra = 0;

  // One corner up
  switch (slope) {
    case 1: quad = xl + yl - 32; break;
    case 2: quad = xl - yl; break;
    case 4: quad = 32 - yl - xl; break;
    case 8: quad = yl - xl; break;
  }
  if (quad > 0)
    height += Math.trunc(quad / 2);

  // One side up
  switch (slope) {
    case 3: height += Math.trunc(xl / 2); break;
    case 6: height += Math.trunc((32 - yl) / 2); break;
    case 9: height += Math.trunc(yl / 2); break;
    case 12: height += Math.trunc((32 - xl) / 2); break;
  }

  // One corner down
  if ([7, 11, 13, 14].includes(slope)) {
    switch (slope) {
      case 7: quadExtra = xl + 32 - yl; quad = xl - yl; break;
      case 11: quadExtra = xl + yl; quad = xl + yl - 32; break;
      case 13: quadExtra = 32 - xl + yl; quad = yl - xl; break;
      case 14: quadExtra = (32 - xl) + (32 - yl); quad = 32 - yl - xl; break;
    }
    if (extraHeight)
      return height + Math.trunc(quadExtra / 2);
    height += 16;
    if (quad < 0)
      height += Math.trunc(quad / 2);
  }

  // Valleys
  if (slope === 10)
    height += Math.trunc(Math.abs(xl - yl) / 2);
  if (slope === 5)
    height += Math.trunc(Math.abs(xl + yl - 32) / 2);
  return height;
}

/** A server and two clients. Player 1 is on the first client and player 2 on the second. */
export class NetworkGame {
  constructor({ headless = false, permissions = { 0: ["scenery"], 1: ["scenery"], 2: ["scenery"] }, palettes } = {}) {
    this.server = new Game({ mode: "server", headless, permissions });
    this.clients = [1, 2].map(playerId => new Game({ mode: "client", playerId, permissions, palettes }));
    this.all = [this.server, ...this.clients];
  }

  /** Runs one tick everywhere, sending actions the way the game does. */
  tick() {
    for (const client of this.clients)
      this.server.receive(client.sent.splice(0));
    const relayed = this.server.tick();
    for (const client of this.clients) {
      client.receive(relayed);
      client.tick();
      assert.equal(client.sent.length, 0, "a client sent actions while running received ones");
    }
  }

  assertInSync() {
    for (const client of this.clients) {
      assert.equal(client.seed, this.server.seed, "random state differs");
      assert.deepEqual(client.placed, this.server.placed);
      assert.deepEqual(client.removed, this.server.removed);
      assert.deepEqual(client.cheats, this.server.cheats);
    }
  }
}
