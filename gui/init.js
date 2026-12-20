"use strict";
const settings = require("./core/settings");
const bottomBar = require("./tools/usage-bottom-bar/index");
const behavior = require("./tools/behavior/index");
const plugin = require("@opencode/plugin");
const ui = require("@opencode/ui");
module.exports = plugin.defineWindow(ctx => settings(ctx, ui, task, [bottomBar, behavior]));
