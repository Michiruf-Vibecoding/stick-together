import { defineConfig } from "vite";
import purr from "@purrnet/vite";

// purr() builds the match (src/sim) into src/game when the dev server starts and on each save.
// These settings are part of the match: every player needs a build with the same ones.
export default defineConfig({
    plugins: [purr({ title: "Stick Together", tickRate: 60, maxPlayers: 8 })],
    build: { target: "esnext" },
});
