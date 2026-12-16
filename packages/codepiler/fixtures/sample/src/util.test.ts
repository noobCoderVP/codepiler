import { shout } from "./util";

if (shout("a") !== "A") throw new Error("shout");
