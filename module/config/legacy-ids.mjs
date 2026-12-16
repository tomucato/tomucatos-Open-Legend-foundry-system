/**
 * Ids that compendium entries of this system had in earlier versions, per pack:
 * old id → the id the same entry has now. Read by module/relink.mjs, which points
 * the links of every world at the entries' present ids.
 *
 * Written by scripts/relink-pack-ids.mjs (every build script runs it too). Entries
 * are only ever added: a world may be updated from any earlier version.
 */
export default {
  "armor": {
    "L5BMCHlU3Qg3fNlT": "5YtGaMyBTxKnqeTC", // Armored Trench Coat
    "LlonzTV52zuO2QLJ": "HaLNQtAecfwIHrbb", // Breastplate
    "Oi7U8GxVMpJwlcym": "QBBPJ33ZMmoXw0re", // Chainmail
    "R6IZ5ANqYTDPEA57": "v1EAI5EMTaOcTApU", // Electropolymer Armor
    "L5LtC6vPPkGmAYjr": "3EItFVwOVXFBjdJe", // Elven Plate Mail
    "isnKYE1oG2DZzJqL": "ODGWPhvKqL1dubjp", // Kevlar Vest
    "Hsba2eEfug0hvFg0": "mHwEAzgpsVG78nTT", // Leather Armor
    "nJS1nFLO6GrrV6S1": "6Q1deFjZUeOaHgjA", // Padded Armor
    "Oi7U8GY6B9MExKvH": "dTCBjPVeew3jICyR", // Plate Mail
    "GOXqMoWF2n3l2uR6": "yS9R1obx7kgIZfuX", // Power Armor
    "Oi7U8G4JqqWxyHLN": "VDOgpB6UczQXqkgl", // Riot Suit
    "Oi7U8GpZwZ56zbsQ": "Vk04AoFT0c36SX1u", // Steelsilk
    "GOXqMoDGmPA07DgP": "VlQKjzdFGkcAfrjJ" // Yoroi Armor
  },
  "banes": {
    "fyWlhhzGU6B3FVPz": "lmdfhpOpbvQBrCZg", // Blinded
    "fyWlhwezzIfbjFJT": "ezXLV7Em1lqGDzOS", // Charmed
    "fyWlhBotXuUtD357": "jsRhTxKuKeRFmXG0", // Deafened
    "fyWlhBotBxzj5hB5": "TWIMRFa8TrGkUiBl", // Death
    "fyWlhBovEgfZkSTr": "CvMzgmea0EneAo6F", // Demoralized
    "M5TnAHm1bWjzhJi9": "CvMzgmea0EneAo6F", // Demoralized
    "fyWlhBqZYiBWEOw0": "XlrDtRx6fM6z0tNr", // Disarmed
    "jCPR9yNXDnmISc4I": "XlrDtRx6fM6z0tNr", // Disarmed
    "fyWlhBM5AAnv4ioW": "eIquI9X4GFBKRnJq", // Dominated
    "fyWlhfoGDMvSaUCo": "cBolruzeRoFKKnHl", // Fatigued
    "fyWlhfqVXzVLT7FR": "lgjKXZNEqzTeMkyU", // Fear
    "H4eeAjn7RGyeOcve": "lgjKXZNEqzTeMkyU", // Fear
    "fyWlhfQuL2sGpKWZ": "qd3yKo9xnX1xXS6L", // Forced Move
    "rwt5CUhK3P5D2la7": "qd3yKo9xnX1xXS6L", // Forced Move
    "fyWlhOHujxA29DHH": "cNon6kSzoBXEtJ6v", // Immobile
    "qgw9kvjj3KndKzet": "cNon6kSzoBXEtJ6v", // Immobile
    "i7TcgLN0TBwz4WJP": "Brfy1q9M8CGG76l0", // Incapacitated
    "fPzhkCAYAcXa3jZK": "xtgK8h0Sdp420ovP", // Knockdown
    "fyWlhscrS7T4Rp7L": "xtgK8h0Sdp420ovP", // Knockdown
    "91dvChKbW6jBCIkj": "5dcfTMztDi4hCc3t", // Memory Alteration
    "fyWlhMvvTjLxac9U": "KD3vdDJLDYBb53nA", // Mind Dredge
    "fyWlhbKAa1XUm88q": "kcgeMMjJq045zajF", // Nullify
    "GLmvmEheLRNcJn3Q": "Ybl3PnMYxoVXhGTG", // Persistent Damage
    "j1KuZeZRqZk2zRrN": "Ybl3PnMYxoVXhGTG", // Persistent Damage
    "fyWlhLHmOcviRPnb": "zZCTn7MhqcupITuj", // Phantasm
    "fyWlhLy2boHxLTR7": "gguuVOSVMGQHMWe3", // Polymorph
    "fGfouj2vuuyiy3vM": "KuprYgrkzwraebWi", // Provoked
    "fyWlhLZIsLG7r5PV": "KuprYgrkzwraebWi", // Provoked
    "fyWlh4l6FKeldB55": "nShn7Ms37SQtXVYF", // Sickened
    "fyWlh4lFe0teYUIK": "Q8320ZzLHfkh05EM", // Silenced
    "fyWlh4y9Ovf3Fflt": "DuhfZsETjoTblSfO", // Slowed
    "ipAMcs3EAqMXErIq": "DuhfZsETjoTblSfO", // Slowed
    "fyWlh4wDUGrP13Z3": "UgOYmBUhOF0r304X", // Spying
    "6zMaRlj9qZbnt3Sx": "huGJAQ0yYsdRVmQA", // Stunned
    "fyWlh4uzpRU2g0AQ": "huGJAQ0yYsdRVmQA", // Stunned
    "fyWlh4uzPCa5eC6u": "FOCTIPo97X9KAqot", // Stupefied
    "OJnYQiM17vniy4tq": "CMY19amkgvnlUJ1j" // Truthfulness
  },
  "boons": {
    "Gj4emRp2x7pRqyMz": "5un7Ui0jxHUjYcgT", // Absorb Object
    "fMZ5vmqdEtfONnhH": "vQJxEyjVuzmGJm9V", // Animation
    "fMZ5vmBLu66WI2kg": "M6hm5pbLlqoNXkl4", // Aura
    "fMZ5v1mIEHOiuIoC": "R0MLzXuOQdi18ZNl", // Barrier
    "fMZ5v1VwKqJ0trpv": "zHMWHTtqYdcExql8", // Blindsight
    "fMZ5v1GWPzMusEsg": "F09MLjlr6Qs9tWXN", // Bolster
    "fMZ5vGfZSBQENM6I": "yi0eZgTcLa4x60Xj", // Concealment
    "fMZ5vZ0CHFk9WOaK": "9PUwkrjeV1gJZhPm", // Darkness
    "fMZ5vZ2Q3UAbmIAk": "u9JqBZn5r88BvbbP", // Detection
    "fMZ5v3lmRTd3jrZX": "6y265nKyy4bHoP3V", // Flight
    "fMZ5vIPpET2htvBj": "tzrDP2TThyP0dFun", // Genesis
    "fMZ5vbOF9KiqaUyg": "G3wb8Y6RmXhgY8CX", // Haste
    "fMZ5vbQxh5HvBXNh": "JexawJJqBQMxU4gG", // Heal
    "kFs4mzrIfTMaDDZs": "1zveE3IdD8AhqHBe", // Insubstantial
    "fMZ5vqMEHWjRpcIW": "xewkoPy9xuperMti", // Invisible
    "fMZ5vdmWXptVKNHD": "t15nGG0EL9TRlO7A", // Life Drain
    "fMZ5vdmH3FXRnz7j": "IVxyB5gsnogAhPdo", // Light
    "3WfThn7IZkBlS6jk": "nd78wQJcVHg2js3k", // Precognition
    "fMZ5vtSBPcmPpxx7": "fW4Vtm47bdRxDN1J", // Reading
    "3WfThHoVsAxdsMTU": "NlLd0d7Izw1QkaUV", // Regeneration
    "fMZ5vtSl0b5QG9S6": "xuKVvZH6vPPJ5W2E", // Resistance
    "fMZ5vtSlXIix9Azd": "7kCL7AlYqk56cJpB", // Restoration
    "fMZ5v8jqvducQMsS": "bcXEg9FHfjPgxtof", // Seeing
    "fMZ5v80XB0tpC6Ks": "T7o0SVmRPVxxqjb7", // Shapeshift
    "bRw3dIrwp4cMRvyN": "9ojN92cpKLjajnee", // Summon Creature
    "fMZ5v8rcK33kqtCI": "KGA0iJD5JpcTTNOc", // Sustenance
    "fMZ5vR84t2xT0lE5": "jCBQcPPVKVV69mC1", // Telekinesis
    "fMZ5vR84tVWsCPt1": "jobQuIAg9y2oa3iC", // Telepathy
    "fMZ5vR84tV6EkIog": "ojOVYcqtP1BgbBBF", // Teleport
    "fMZ5vRY6T6NecyUO": "GKPteX4l7QApwKLj", // Tongues
    "IBIkQgmTpSrymJjK": "BHFVCo4yHVy7yxN6", // Transmutation
    "fMZ5vRHQr4FWk6Ig": "y0D6Sb5cJcuvRAz7" // Truesight
  },
  "feats": {
    "Y7v1znV8rOHpdwy8": "UoDkZ2SsvbZEJ3Qs", // Alternate Form (I - II)
    "nxczAN54UawxXb3K": "gqzxYLeKuyBlxgI7", // Area Manipulation (I - V)
    "DHCI7kRmi7id6hBE": "QwQoyeVfeyedrKDa", // Armor Mastery (I - II)
    "DNLNwSswP6RhNgkh": "9HC5lrXXU4AXlHzf", // Attack Redirection
    "ntlmOoAdnEJLR1DW": "2bs5EsS4Mnq4VaOR", // Attack Specialization (I - IX)
    "W6DWHG1XkeQTdLxX": "pSxegE0PabcQHpwW", // Attribute Substitution (I - II)
    "dgfLp3WA1rDqzqzX": "EliYfLDyoBVBm84W", // Bane Focus
    "a6ndBLMC4mx5nVKu": "fUsZZJB0kpx19Lif", // Battle Trance
    "6Yx2z3a5NcwyNs33": "Cezw0fQlg7g43pky", // Battlefield Opportunist (I - V)
    "JcMKhg7W0IDfIDfF": "NMIH2aACWOnOcPpy", // Battlefield Punisher
    "J8Au61aBNYquxqOO": "DPtCXzfuACf9bSzM", // Battlefield Retribution
    "dgfLp36pBp4DYheJ": "RY1C9fXan3hi4nP8", // Boon Access
    "FhgRVwWCFvrGPCNb": "P0E90peyl2TmpDhy", // Boon Focus (I - III)
    "kdNzsxKHkPJKc4w8": "gkKPwhtpRrk09XmM", // Breakfall (I - II)
    "2ANk4rCzhGUe9ppg": "jTrJIv2kcRW1qXIC", // Brutal Intimidation
    "dgfLpI0ZOADnoAy2": "mPtf7YnHlPsIiEVB", // Climbing
    "YOkwc7tB0HtJ7E24": "DhcEAXlMdpDd337U", // Combat Follow-through
    "Jy45RaT4AZ97Mdaf": "39c4ISTViCjDSA3e", // Combat Momentum
    "kdNzsscA45NEDHJN": "ZWFZCqzCCCzJnf3V", // Companion (I - III)
    "WMPLg9Q40vdPMEmw": "typqPYF6UzgvMONc", // Craft Extraordinary Item (I - III)
    "JrAJHvQB5gWoLaFb": "cELylBlEn8uWuoST", // Craft Mundane Item (I - II)
    "YO9PVSYfAcV9WW2Y": "cTvSZJ6WNPN2LW4I", // Crushing Blow
    "FhgRVAUQWeM4KRM2": "70nbY2FDcCIEsQiO", // Death Blow (I - II)
    "DLiZce9oYwCJUHvn": "QZhTKI2cxX5yGDkw", // Deathless Trance
    "4sTwWhEq37mPvsSl": "ewAGXSYOS8xDZndl", // Defensive Mastery
    "6x01HggIfSZJTDja": "MXqo8Sc6tPTfAqUz", // Defensive Reflexes (I - IX)
    "Jab4eLXYGGt02bvU": "JXnuNU8R7OKd5NfC", // Destructive Trance
    "dgfLpZUPduskoaYy": "fl4zGpazrXHYXKTK", // Diehard
    "SL1la2Kvc5x5Y73c": "UPCJhwdfkFfRsKSt", // Energy Resistance (I - IV)
    "jJzRIhDEf4cNr7cj": "1TkPJdShwuYRkVIT", // Evasive Footwork
    "ohDOVuRPikZxkxkz": "jl2aSJm7qtsQqbjY", // Extraordinary Defense (I - III)
    "DHCwJnUzziLZR2Cv": "9NXcLKNinr7REybT", // Extraordinary Focus
    "DHCYjr5QceHHdAqV": "XVWVPFUGOAs3huNY", // Extraordinary Healing
    "dgfLp5qR5NR9kBfP": "2xR0TQZmt014VhXQ", // Fast Draw
    "Do5lJxiLp3jd21C5": "QEnpVAqwhhYbOgIM", // Fast Tracker
    "0LVMgtQ0ar1UwUpL": "bJ35fvwl2FpbJc4C", // Ferocious Minions (I - III)
    "YdY4dT83P0hrzLRY": "kzo8kc698ms7sm0D", // Fleet of Foot (I - III)
    "dgfLp5dodbGcwEUa": "VXWijPSEp0jAvYrt", // Flying
    "FhgRVzIgUs0ejcUW": "lAzeWKMRrD5L9z86", // Great Leap (I - III)
    "YD0GDffdE801F2M9": "KpkPRHBEss9B0LqF", // Hallucination (I - II)
    "JvpPqraWOKwpM7AW": "qxXiEvZBvtAC0UGW", // Heightened Invocation (I - III)
    "dgfLpTOZZmqdteYU": "lY37pd8QzOaB0Csk", // Hospitaler
    "TgiuJHkM9hxiRYD7": "4z2Whzyp0Gra61FP", // Impervious Trance
    "3eDdmh6Q6AZBrn4J": "d0paMPR8sDglaptw", // Indomitable Endurance (I - V)
    "qW0pE3NarMw6YURR": "gACX3l1Ses1i9QSV", // Indomitable Resolve (I - III)
    "qqSyzVFm8mM2i6JN": "Zk6lf7jrtbHWnr0F", // Inspiring Champion (I - III)
    "kdNzsMNBQ89bejBH": "6cIfRuGt1GGhyHrG", // Knowledge (I - III)
    "WWX1UMyGjeFx6EYr": "nbAbv78X9GXqVBu3", // Lethal Strike (I - IX)
    "6x01HYc1tWa6S9O8": "3xq7xftvyZHYDDij", // Lightning Reflexes (I - V)
    "dgfLpVecjMU5pVpn": "aKOrLIjqyY41150u", // Longshot
    "yeFZh0hFZ0rhNzAT": "OrVaLrPDHbR1j7tZ", // Martial Focus
    "WWP5X6jIqjrlVZqt": "b7ORfBOJFojB8NaC", // Master Tracker
    "dgfLpkdqJgsqYKa4": "f2Dr4bUiypBJdnQM", // Mimic
    "ZISJtD9MYmefpRZm": "KiV3LhtqWVneneqR", // Multi-Attack Specialist (I - VI)
    "CXfGlfkL8Lae1Dm6": "ZjBRFZ3ttTbyxY2Z", // Multi-Bane Specialist
    "eaW44bX5NZdyMHpA": "e6WHvuoneVZCKrRM", // Multi-Target Attack Specialist (I - V)
    "jeHODWlwiFJnIoR8": "k9ndaUT9hySojxSX", // Multi-Target Boon Expert
    "BQBHmWrlPWybvflX": "Um7UAUc9jvUBXit0", // Multi-Target Boon Specialist (I - IX)
    "6tBQsAYk06CzEV8o": "nkU1Q81aG8EnOTyO", // Natural Defense (I - III)
    "cLtjdfkeuIJkdNqI": "nPxpIuyHXVHYoy8k", // Overpowering Strike
    "dgfLpPosRV95120n": "8otiXG2nvuOidEbC", // Potent Bane
    "Jab4eL1Ypryblw2t": "n3MQMmAkC4ZMbQuu", // Reactionary Trance
    "jtX4ucJALRApQM7d": "h16HOyMrNatOnwqK", // Reckless Attack
    "dgfLpvCfg6hIMoWC": "7Gyx1AUpq2bKg5hH", // Resilient
    "JvqFsUiyyNJsigML": "c29S9u7qcErWbPsy", // Sentinel (I - III)
    "jWKz8R0yLd43zkAZ": "cbrp1nMPZomJx8NB", // Silencing Strike
    "JwIIDaGKEEqYsQLo": "bTxCHjKuodbYr4I9", // Skill Specialization (I - V)
    "lKT874Q2KzYV1KzR": "K7olUYXVoXWAUVBt", // Superior Concentration (I - III)
    "dgfLpALGzuzVqkQe": "APiKFJWPA6GNKUtt", // Swimming
    "JCiQXYAhIaS57ot4": "7I9KO9KVms4XFDZy", // Sworn Enemy (I - IX)
    "0rbtXYl7yrwOXt1S": "Ws9Fx3ndQPRRWwYt", // Tough as Nails (I - II)
    "5YMiPPqnPaFMqzPF": "f1GM4dISf1qxdw55", // Two Weapon Brute
    "bHcXJacxfiFi4xTt": "XLWq4EG2XbOFmonx", // Two Weapon Defense
    "4dVtvSo1XtqW3RUc": "OltZ3bUfwZ5waQRJ", // Unending Charm
    "dgfLpgWSm3IZA0Sb": "yepvt2Tk32qSAVmv", // Untrackable
    "0cyI8A1kFgpUc1rZ": "lKJeqdVGmUN9AdRq", // Vicious Strike
    "dgfLpCFMsSkD9XF5": "isB5gijE2xFJMa5x", // Wealthy
    "r0BNdi9FnE2LSEKp": "iQYtJBGwAM0NfqpT" // Well-Rounded
  },
  "weapons": {
    "WExjGQ28rKZJucWq": "n66abTW73SzSINGC", // Baseball Bat
    "rFGkPzZPC3HaKs41": "jrBx8w2WrdBEaP0T", // Bastard Sword
    "0naabfVFXoTrEpH1": "ZoVKZmjeg8MGYEmr", // Blow Gun
    "ESBLig6ahSr0WznQ": "E1laFmEolUnymZLb", // Bowie Knife
    "0naabfVUb7l066CQ": "NuoNfwh3xp4c9xNJ", // Cannon
    "0naabfVUmT8WVWJf": "CaerZXJrlbgzF7mr", // Chainsaw
    "0naabfVUk9WZgSHl": "7Vu85B4eeRaH7b1q", // Claymore
    "0naabfVUkJ7hT7jp": "dIZ4bnnsdSCtttdt", // Club
    "0naabfVhWJGZh5d1": "JeaKAaKfBnjkaxdf", // Dagger
    "0naabfVhWO4YMEUI": "T6VkUW31nzaLVUE9", // Dart
    "0naabfVDQkpFQjzT": "OIytaxQjRw9cWMzA", // Falchion
    "loOaEwKwjJUWXU8O": "pcJcYuX3CYZOG6zH", // Firebomb Elixir
    "rfYEFpR1lsRKsuez": "WE8YbkSlZfqMhIl5", // Flamethrower
    "0naabfVSQZYq9Hdx": "VNINHZ94LR9jay6A", // Glaive
    "0naabfVSofEiyt54": "x6MffzXjWAtZL0cb", // Great Axe
    "khOgtfd88DMgr0jh": "jK9nnmEDpvMycLIc", // Greatsword
    "0naabfVSofXacNlt": "0PsFqbEeUSSIc5ZF", // Grenade
    "0naabfVf8cidzp77": "zVLIbAKQCqLEjzR1", // Halberd
    "0naabfVf88e7YyIY": "UTMdxGym0lZhyCxD", // Handgun
    "0naabfVf8oXXuykW": "6twY9NvEyuzbx2Q2", // Hatchet
    "tVsrzV3bidReWD1c": "L2UFdqmcksInwJgc", // Heavy Crossbow
    "k7FsoEVuPzVIA9wl": "ttvmWqMOkFhNWTxM", // Improvised Weapon
    "0naabfVQtvCqRzpf": "z1u1DQLHRgXjwWAW", // Katana
    "cGD9CmGCHGRlR3mZ": "7znADUt47byHIpp6", // Laser Pistol
    "oSNTEWIu9ELD7Lcc": "3wIOHDfWxABWEO5C", // Laser Rifle
    "tVsrzV3ZUtTBFw0X": "OTBuCubsjVg08EhV", // Light Crossbow
    "0naabfVdImr16J5v": "tmBOPtsN9MaW6T0m", // Longbow
    "0naabfVdImr8yHoa": "jYkD2BX8chdnQY8f", // Longspear
    "0naabfVdImr8D0Ua": "p96hegMOK0yvZlcE", // Longsword
    "0naabfVsj9thFn5b": "2S9PO3Th74iHNYTY", // M16
    "0naabfVs9CLfrxr5": "BbsFxivoj05MVbx4", // Mace
    "0naabfVs9CUDBo8K": "zRV4QLC1tlsez6Fc", // Machete
    "0naabfVs9qmiqCMG": "ayeAglsWCN7kiYq7", // Maul
    "oPuozJbWltTSzjwJ": "aNk25ExXAQE0Cwez", // Multi-tool
    "0naabfV9ELyYfnWW": "7o08ois15gK2N1zy", // Naginata
    "0naabfV9g7DYDBqw": "ICSOObBGRnFwjXev", // No-dachi
    "0naabfVrkCDz7UqH": "sRMsSb8cIAKZPeTz", // Pitchfork
    "zBQ8BpxNUPjBUiRJ": "QlQ8Xjuv5yooCi95", // Pump Shotgun
    "0naabfVN4c9X1WOM": "1BGrJHZTTWfIRLHp", // Revolver
    "0naabfVNAS873nbp": "LuhENrDUxAL0c2ZZ", // Rifle
    "oDWo3NNHcRx7ygjO": "wN2nM7fy6CYqbCxO", // Riot Shield
    "0naabfVcRKYsNRy4": "Wr9O8nWqymGpP6am", // Sawblade
    "Gm3wbwx4tMPbivDv": "wQ8duTcr2jgkBgtY", // Sawed-off Shotgun
    "0naabfVcvu5MQdPn": "bvarV2MX10dGKwkH", // Scimitar
    "0naabfVccx5Xnt75": "IQ9wKD4sssFz2g29", // Shiv
    "0naabfVccPbV7OTP": "q49KhURSRD4gdIxM", // Shortbow
    "8hyGP71Ao3h9YyvY": "xTXYC0gxuKu0JwwT", // Shortspear
    "khOgtfdIwDFVc1YS": "nQViAYaUi2W6vr7L", // Shortsword
    "ZvBzoQSxREM3WIMX": "PqAkANYP57613wZf", // Sledge Hammer
    "VyNxIqaZs7lvLQmJ": "OMgoYkJMVW9YoQzu", // Small Shield
    "E9D3Gag3vqizD5Zg": "MwtTAbUwo1xKMuGW", // Sniper Rifle
    "0naabfVcm71Z7ltv": "1m64h06Xz04tQx60", // Staff
    "VUc9QgyP8iRGP5qI": "L6Yz1wdBoPe6rwBb", // Submachine Gun
    "VyNxIqaMFuFHtogr": "nsxuHXjVjeVImWMV", // Tower Shield
    "crjqCAW99yOd6IKr": "PZt4Y98EQ6qghmxS", // Unarmed Strike
    "0naabfVa7d92hkpP": "2V7jeyu1Fj9vD2Lt" // Warhammer
  }
};
