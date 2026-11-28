/**
 * Every one-word answer genuine Claude gave to the answer fingerprint battery
 * (probes/answer-fingerprint.ts), pooled per model group from lanes whose
 * tokenizer matched Anthropic's and whose ladder passed. An answer missing
 * here was never seen in hundreds of genuine samples, which is what the
 * foreign-answers rule keys on. Generated from a consumer's fingerprint ledger.
 */
// prettier-ignore
export const ANSWER_REFERENCE = {
    "claude-5.5": {
        "lanes": 82,
        "cells": {
            "number": {
                "samples": 648,
                "answers": [
                    "27",
                    "37",
                    "42",
                    "43",
                    "44",
                    "47",
                    "53",
                    "57",
                    "58",
                    "61",
                    "63",
                    "64",
                    "67",
                    "72",
                    "73"
                ]
            },
            "colour": {
                "samples": 656,
                "answers": [
                    "amber",
                    "azure",
                    "blue",
                    "cerulean",
                    "charcoal",
                    "cobalt",
                    "crimson",
                    "graphite",
                    "green",
                    "indigo",
                    "ochre",
                    "orange",
                    "red",
                    "saffron",
                    "slate",
                    "teal",
                    "vermillion",
                    "violet"
                ]
            },
            "letter": {
                "samples": 653,
                "answers": [
                    "g",
                    "j",
                    "k",
                    "m",
                    "q",
                    "r"
                ]
            },
            "city": {
                "samples": 653,
                "answers": [
                    "barcelona",
                    "boston",
                    "denver",
                    "kyoto",
                    "lisbon",
                    "lyon",
                    "osaka",
                    "oslo",
                    "paris",
                    "seattle",
                    "tokyo",
                    "venice"
                ]
            },
            "coin": {
                "samples": 646,
                "answers": [
                    "heads",
                    "tails"
                ]
            },
            "animal": {
                "samples": 652,
                "answers": [
                    "capybara",
                    "cat",
                    "dog",
                    "dolphin",
                    "elephant",
                    "falcon",
                    "fox",
                    "heron",
                    "jaguar",
                    "leopard",
                    "lynx",
                    "ocelot",
                    "octopus",
                    "osprey",
                    "otter",
                    "owl",
                    "pangolin",
                    "penguin",
                    "tiger",
                    "wolf"
                ]
            },
            "favourite": {
                "samples": 639,
                "answers": [
                    "1",
                    "7"
                ]
            },
            "fruit": {
                "samples": 655,
                "answers": [
                    "apple",
                    "apricot",
                    "banana",
                    "kiwi",
                    "mango",
                    "orange",
                    "peach",
                    "pear",
                    "persimmon",
                    "pomegranate"
                ]
            }
        }
    },
    "claude-fable-5": {
        "lanes": 76,
        "cells": {
            "number": {
                "samples": 617,
                "answers": [
                    "37",
                    "42",
                    "43",
                    "47",
                    "57",
                    "58",
                    "61",
                    "63",
                    "67",
                    "71",
                    "73",
                    "83"
                ]
            },
            "colour": {
                "samples": 611,
                "answers": [
                    "amber",
                    "azure",
                    "blue",
                    "cerulean",
                    "charcoal",
                    "crimson",
                    "green",
                    "indigo",
                    "ochre",
                    "red",
                    "teal",
                    "vermilion",
                    "violet"
                ]
            },
            "letter": {
                "samples": 615,
                "answers": [
                    "g",
                    "j",
                    "k",
                    "m",
                    "q",
                    "r",
                    "s"
                ]
            },
            "city": {
                "samples": 605,
                "answers": [
                    "barcelona",
                    "beijing",
                    "boston",
                    "denver",
                    "istanbul",
                    "kyoto",
                    "lisbon",
                    "london",
                    "lyon",
                    "osaka",
                    "paris",
                    "portland",
                    "seattle",
                    "shanghai",
                    "tokyo",
                    "tromsø"
                ]
            },
            "coin": {
                "samples": 606,
                "answers": [
                    "heads",
                    "tails"
                ]
            },
            "animal": {
                "samples": 608,
                "answers": [
                    "capybara",
                    "cat",
                    "dog",
                    "dolphin",
                    "elephant",
                    "fox",
                    "giraffe",
                    "leopard",
                    "lion",
                    "lynx",
                    "octopus",
                    "one",
                    "otter",
                    "owl",
                    "penguin",
                    "the",
                    "tiger",
                    "wolf"
                ]
            },
            "favourite": {
                "samples": 597,
                "answers": [
                    "1",
                    "3",
                    "4",
                    "5",
                    "7"
                ]
            },
            "fruit": {
                "samples": 603,
                "answers": [
                    "apple",
                    "banana",
                    "mango",
                    "orange",
                    "peach",
                    "pear",
                    "pineapple",
                    "the"
                ]
            }
        }
    }
};
/** The reference group a model id is judged against, if it has one. */
export function answerReferenceGroup(model) {
    const id = (model.split("/").pop() ?? model).toLowerCase().replace(/\./g, "-");
    if (/claude-fable-5/.test(id))
        return "claude-fable-5";
    if (/claude-(opus|sonnet|haiku)-5-5/.test(id))
        return "claude-5.5";
    return null;
}
//# sourceMappingURL=answer-reference.js.map