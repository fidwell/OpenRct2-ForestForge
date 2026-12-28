/// <reference types="@openrct2/types" />

import { startup } from "./startup";

registerPlugin({
  name: "ForestForge",
  version: "1.0.0",
  authors: ["fidwell"],
  type: "remote",
  licence: "MIT",
  minApiVersion: 111,
  targetApiVersion: 127, // src/openrct2/scripting/ScriptEngine.h
  main: startup,
});
