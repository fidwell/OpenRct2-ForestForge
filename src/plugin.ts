/// <reference types="@openrct2/types" />

import { startup } from "./startup";

// Filled in from package.json when building (see rollup.config.js)
declare const PLUGIN_VERSION: string;

registerPlugin({
  name: "ForestForge",
  version: PLUGIN_VERSION,
  authors: ["fidwell"],
  type: "remote",
  licence: "MIT",
  minApiVersion: 111,
  targetApiVersion: 127, // src/openrct2/scripting/ScriptEngine.h
  main: startup,
});
