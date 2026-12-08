import everyone from "@everyonesradio/config/eslint";

export default everyone({
  tsconfigRootDir: import.meta.dirname,
  importPathGroups: [
    {
      pattern: "@react95/**",
      group: "external",
      patternOptions: { matchBase: true },
      position: "before",
    },
    {
      pattern: "@lib/**",
      group: "internal",
      patternOptions: { matchBase: true },
    },
    {
      pattern: "react-icons/**",
      group: "object",
      patternOptions: { matchBase: true },
    },
  ],
});
