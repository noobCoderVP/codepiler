import { describe, expect, it } from "vitest";
import {
    FieldChecks,
    isBoolean,
    isIntegerIn,
    isOneOf,
    isString,
    isStringOrNull,
    validFields
} from "./saved-fields";

type Settings = {
    name: string;
    label: string | null;
    mode: "a" | "b";
    size: number;
    on: boolean;
};

const checks: FieldChecks<Settings> = {
    name: isString,
    label: isStringOrNull,
    mode: isOneOf("a", "b"),
    size: isIntegerIn(1, 10),
    on: isBoolean
};

describe("validFields", () => {
    it("keeps every valid field", () => {
        const saved = { name: "x", label: null, mode: "b", size: 10, on: false };
        expect(validFields(saved, checks)).toEqual(saved);
    });

    it("drops fields that are invalid, missing or unknown", () => {
        const saved = { name: 3, mode: "c", size: 4.5, on: true, removed: "old" };
        expect(validFields(saved, checks)).toEqual({ on: true });
    });

    it("gives no fields for anything that isn't an object", () => {
        for (const saved of [null, undefined, "text", 7, true]) {
            expect(validFields(saved, checks)).toEqual({});
        }
    });
});

describe("isIntegerIn", () => {
    it("passes whole numbers in the range, its ends included", () => {
        const check = isIntegerIn(1, 10);
        expect([1, 5, 10].map(check)).toEqual([true, true, true]);
        expect([0, 11, 2.5, NaN, "5"].map(check)).toEqual([false, false, false, false, false]);
    });
});

describe("isOneOf", () => {
    it("passes only the listed values, without converting types", () => {
        const check = isOneOf("auto", 2, 4);
        expect(["auto", 2, 4].map(check)).toEqual([true, true, true]);
        expect(["2", 3, null].map(check)).toEqual([false, false, false]);
    });
});
