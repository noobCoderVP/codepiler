import { login } from "./auth";
import { shout } from "./util";

export function main(user: string) {
    return shout(login(user));
}
