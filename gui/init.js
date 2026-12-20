const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")
const settings = require("./core/settings")
const bottomBar = require("./tools/usage-bottom-bar/index")
const behavior = require("./tools/behavior/index")

module.exports = plugin.defineWindow(ctx => settings(ctx,ui,task,[bottomBar,behavior]))
