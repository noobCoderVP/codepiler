import { region } from "~/config";

export function openSession(user: string) {
    return { user, region };
}
