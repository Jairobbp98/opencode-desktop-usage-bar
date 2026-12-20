"use strict";
// Rune's data directory is private to the plugin. Use a fixed local helper for
// the global file. Only stdin carries the draft, never the command line.
const helper = require("./agents-source");
async function agents(processService, request) {
    const output = await processService.RunAsync({
        program: "node", args: ["-e", helper], timeout: 10, stdin: JSON.stringify(request)
    });
    if (!output.ok)
        throw Error("agentsIO");
    const result = JSON.parse(output.stdout);
    if (!result || typeof result !== "object")
        throw Error("agentsIO");
    if ("conflict" in result && result.conflict === true)
        return { conflict: true };
    if ("content" in result && (result.content === null || typeof result.content === "string"))
        return { content: result.content };
    throw Error("agentsIO");
}
module.exports = agents;
