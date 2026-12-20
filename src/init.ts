import settings = require("./core/settings")
import bottomBar = require("./tools/usage-bottom-bar/index")
import behavior = require("./tools/behavior/index")
import type { SettingsContext, SettingsUI } from "./types/desktop"

type BarEnvironment = Parameters<typeof bottomBar>[0]
type BehaviorEnvironment = Parameters<typeof behavior>[0]
type Context = SettingsContext & BarEnvironment["ctx"] & BehaviorEnvironment["ctx"]
type UI = SettingsUI & BarEnvironment["ui"] & BehaviorEnvironment["ui"]
type Task = BarEnvironment["task"] & BehaviorEnvironment["task"]

// Desktop supplies these modules and task at runtime.
declare function require(name: "@opencode/plugin"): { defineWindow(setup: (ctx: Context) => void): unknown }
declare function require(name: "@opencode/ui"): UI
declare const task: Task

const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")

export = plugin.defineWindow(ctx => settings<Context, UI, Task>(ctx,ui,task,[bottomBar,behavior]))
