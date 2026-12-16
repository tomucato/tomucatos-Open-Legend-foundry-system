#!/usr/bin/env node
/**
 * Record the compendium ids that changed since earlier releases, so that worlds
 * are relinked (see scripts/lib/pack-ids.mjs). The build scripts do this
 * themselves; run it after changing packs/_source any other way. Only reads and
 * writes source files, so Foundry may be running.
 *
 * Usage:  node scripts/relink-pack-ids.mjs
 */
import { reportChangedIds } from "./lib/pack-ids.mjs";

process.exitCode = (await reportChangedIds()) ? 0 : 1;
