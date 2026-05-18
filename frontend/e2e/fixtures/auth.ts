import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "@playwright/test";

const TOKEN_KEY = "amine_jwt";

const USERS: Record<
  string,
  { id: string; role: string; email: string }
> = {
  "1": { id: "111111", role: "1", email: "test11@gmail.com" },
  "2": { id: "222222", role: "2", email: "test22@gmail.com" },
  "3": { id: "333333", role: "3", email: "test33@gmail.com" },
  "4": { id: "444444", role: "4", email: "test44@gmail.com" },
};

let cachedTokens: Record<string, string> | null = null;

function loadTokens(): Record<string, string> {
  if (cachedTokens) return cachedTokens;
  const e2eDir = path.dirname(fileURLToPath(import.meta.url));
  const backendRoot = path.resolve(e2eDir, "../../../backend");
  const venvPy =
    process.platform === "win32"
      ? path.join(backendRoot, ".venv", "Scripts", "python.exe")
      : path.join(backendRoot, ".venv", "bin", "python");
  const py = existsSync(venvPy)
    ? venvPy
    : (process.env.E2E_PYTHON ?? "python3");
  const script = path.join(backendRoot, "scripts", "gen_e2e_tokens.py");
  try {
    const out = execFileSync(py, [script], { encoding: "utf8", cwd: backendRoot });
    cachedTokens = JSON.parse(out.trim()) as Record<string, string>;
    return cachedTokens;
  } catch {
    throw new Error(
      "Could not generate E2E JWT tokens. Ensure backend venv exists and scripts/gen_e2e_tokens.py runs."
    );
  }
}

export type TestRole = "1" | "2" | "3" | "4";

export async function loginAs(page: Page, role: TestRole, goto = "/rappels") {
  const tokens = loadTokens();
  const token = tokens[role];

  await page.context().clearCookies();
  await page.addInitScript(
    ({ key, tok }) => {
      localStorage.clear();
      localStorage.setItem(key, tok);
    },
    { key: TOKEN_KEY, tok: token }
  );

  await page.goto(goto);
  await page.waitForLoadState("domcontentloaded");
}

export function expectedNavForRole(role: TestRole): string[] {
  const common = ["Rappels", "Convocations", "Action de Formation"];
  switch (role) {
    case "1":
      return common;
    case "2":
      return [...common, "Mes F001"];
    case "3":
      return [
        ...common,
        "Gestion Convocations",
        "Consultation F001",
        "Tableaux de Bord",
      ];
    case "4":
      return [
        ...common,
        "Gestion Convocations",
        "Consultation F001",
        "Gestion Formulaires",
        "Liste des employés",
        "Tableaux de Bord",
      ];
    default:
      return common;
  }
}

export function forbiddenNavForRole(role: TestRole): string[] {
  switch (role) {
    case "1":
      return ["Mes F001", "Gestion Convocations", "Gestion Formulaires", "Liste des employés"];
    case "2":
      return ["Gestion Convocations", "Consultation F001", "Gestion Formulaires"];
    case "3":
      return ["Mes F001", "Gestion Formulaires", "Liste des employés"];
    default:
      return ["Mes F001"];
  }
}
