import { runLiveCollection } from "../collect/live-collection.js";

const arg = process.argv.find((a) => a.startsWith("--competitors="));
const ids = arg?.split("=")[1]?.split(",");
const result = await runLiveCollection(ids);
console.log(JSON.stringify(result, null, 2));