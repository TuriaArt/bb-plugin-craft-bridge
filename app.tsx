import { definePluginApp } from "@get-bb/plugin-sdk/app";
import { WORDCRAFT_EXTENSIONS } from "./src/shared/extensions.ts";
import { CraftViewer } from "./src/viewer/CraftViewer.tsx";

export default definePluginApp((app) => {
  app.slots.fileOpener({
    id: "wordcraft",
    title: "Craft Bridge — WordCraft",
    extensions: [...WORDCRAFT_EXTENSIONS],
    component: CraftViewer,
  });
});
