# ForestForge

A plugin for OpenRCT2 that procedurally generates foliage in a painted area.

<img width="1038" height="571" alt="image" src="https://github.com/user-attachments/assets/32f60db4-efdd-41f5-b997-24a840be22ee" />

## Installation

1. This plugin requires at least OpenRCT2 version v0.5.0 (release) or the newest develop version.
2. Download the latest version of the plugin from the [Releases page](https://github.com/fidwell/OpenRct2-ForestForge/releases).
3. Put the downloaded .js file into your `/OpenRCT2/plugin` folder.
4. The plugin settings window can be found in-game in the dropdown menu under the map icon.

For multiplayer, install the plugin on the server. Players who join get it automatically.

## Usage

1. Open **Forest Forge** from the map menu.
2. Choose a palette, a tool, a brush size, and a density.
3. Click **Activate tool**, then drag over the map.

There are two tools:

- **Fill**: select an area, then click **Apply** to fill it all at once. Use **Remove** mode to unselect tiles.
- **Sculpt**: grow a forest while you drag. It blends in with nearby scenery and never replaces any. Use **Remove** mode to clear scenery (only touching items in the selected palette).

Tiles that are under water or already have something else on them are skipped. The "Disable clearance checks" and "Disable support limits" cheats are turned on while scenery is placed, then set back to how you had them.

### Built-in palettes

- Autumn
- Coniferous forest
- Desert
- Highlands
- Jungle
- Mediterranean
- Mixed woodland
- Pine forest
- Redwood forest
- Snowy forest
- Swamp
- Tropical coast

Scenery that isn't available in your park is skipped, so some palettes may look sparse. The plugin tells you how many objects are missing.

### Custom palettes

Use the second tab to create a palette, or copy a built-in one to edit. To add an object, click the eyedropper, then click a piece of small scenery in your park. You can set each object's weight (how often it appears), vertical offset (how deep it's buried), and colours.

Or use the third tab to make a palette from scenery that is already in your park: activate the tool, paint over the scenery, and click **Create palette**.

To share a palette, click the export button (the floppy disk) and press Ctrl+C to copy its text. To add one that you received, click the import button and press Ctrl+V.

## Credits

Thanks to [Basssiiie](https://github.com/Basssiiie/) for work on the [FlexUI](https://github.com/Basssiiie/OpenRCT2-FlexUI) framework and the [TypeScript template](https://github.com/Basssiiie/OpenRCT2-Simple-Typescript-Template).

Foliage design concepts from [Dr. Dirt](https://www.youtube.com/watch?v=3rzU9aP4ptg) and [Deurklink](https://www.youtube.com/watch?v=xqCSyl5PvtA).

Original concept stolen from Oli414.
