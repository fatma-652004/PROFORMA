import type { FormF001Data, ObjectifAssigne, TrainingRequest } from "../components/forms/FormF001";

const OBJECTIF_KEYS: (keyof ObjectifAssigne)[] = [
  "sensibilisation",
  "formationInterne",
  "controleDistance",
  "coursRattrapage",
  "formationAvancee",
  "formationIntermediaire",
];

export function parseObjectifs(csv: string | null | undefined): ObjectifAssigne {
  const obj = OBJECTIF_KEYS.reduce(
    (acc, k) => ({ ...acc, [k]: false }),
    {} as ObjectifAssigne
  );
  if (!csv) return obj;
  const base = csv.split("|")[0];
  base.split(",").forEach((key) => {
    const k = key.trim() as keyof ObjectifAssigne;
    if (k in obj) obj[k] = true;
  });
  return obj;
}

export function parseNaturesFromObjective(
  objective: string | null | undefined
): string[] {
  if (!objective?.includes("|natures:")) return [];
  return objective.split("|natures:")[1]?.split(",").filter(Boolean) ?? [];
}

export function mapApiToFormData(
  data: Record<string, unknown>
): Partial<FormF001Data> {
  const suggestions = Array.isArray(data.training_suggestions)
    ? data.training_suggestions
    : [];
  return {
    annee: String(data.year ?? new Date().getFullYear()),
    avisChefHierarchique: String(data.superior_notice ?? ""),
    nomSignatureChef: String(data.director_signature ?? ""),
    trainingRequests: suggestions.map((s: Record<string, unknown>) => ({
      id: String(s.id_sugg ?? Date.now()),
      matricule: String(s.id_emp ?? ""),
      theme: String(s.theme ?? ""),
      objectifAssigne: parseObjectifs(String(s.objective ?? "")),
      natures: parseNaturesFromObjective(String(s.objective ?? "")),
      resultatEscompte: String(s.expected_result ?? ""),
    })) as TrainingRequest[],
  };
}

export function serializeObjectifs(obj: ObjectifAssigne): string {
  return OBJECTIF_KEYS.filter((k) => obj[k]).join(",");
}
