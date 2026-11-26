import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Server Action의 사용하지 않는 prevState 등 "_" 접두사 인자는 허용
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      // 서버 로그는 src/server/logger.ts 사용
      "no-console": "error",
    },
  },
  {
    files: ["src/server/logger.ts", "prisma/seed/**", "scripts/**"],
    rules: { "no-console": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // 알파에이지 결과지 앱은 별도 프로젝트(자체 설정·테스트)
    "alphaage/**",
  ]),
]);

export default eslintConfig;
