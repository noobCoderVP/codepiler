import { openSession } from "./session";

export function login(user: string) {
    return openSession(user).user;
}
