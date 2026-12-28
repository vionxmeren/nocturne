// Static preload for test files that render EditorApp. Dialogs and the command
// palette are lazy chunks in the app; loading them while the test module boots
// keeps dynamic imports resolved before a test's first query under load.
import '../src/editor/components/Dialogs';
import '../src/editor/components/CommandPaletteLayer';
