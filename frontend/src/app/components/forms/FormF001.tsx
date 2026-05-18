import { useState, useEffect } from "react";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "../ui/card";
import { Button }   from "../ui/button";
import { Input }    from "../ui/input";
import { Label }    from "../ui/label";
import { Textarea } from "../ui/textarea";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { FileText, Brain, Plus, Trash2, Save, X } from "lucide-react";
import { API, useAuth } from "../../context/AuthContext";

interface MlRecommendation {
  theme: string;
  classe: string | null;
  score_final: number;
  score_demo: number;
  nb_ratings: number;
}

interface MlRecommendResponse {
  id_emp: string;
  name_emp: string;
  name_department: string;
  recommendations: MlRecommendation[];
}

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Nature {
  id_nature: string;
  name_nature: string;
}

export interface Department {
  id_department: string;
  name_department: string;
}

export interface Employee {
  id_emp: string;
  name_emp: string;
}

export interface ObjectifAssigne {
  sensibilisation: boolean;
  formationInterne: boolean;
  controleDistance: boolean;
  coursRattrapage: boolean;
  formationAvancee: boolean;
  formationIntermediaire: boolean;
}

export interface TrainingRequest {
  id: string;
  matricule: string;
  theme: string;
  objectifAssigne: ObjectifAssigne;
  natures: string[];           // ids des natures cochées
  resultatEscompte: string;
}

export interface FormF001Data {
  stipt: string;
  sce: string;
  encadre: string;
  departement: string;
  annee: string;
  trainingRequests: TrainingRequest[];
  avisChefHierarchique: string;
  nomSignatureChef: string;
}

export interface FormF001Props {
  initialData?: Partial<FormF001Data>;
  onSubmit?: (data: FormF001Data) => void;
  onCancel?: () => void;
  readOnly?: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const defaultObjectif = (): ObjectifAssigne => ({
  sensibilisation: false,
  formationInterne: false,
  controleDistance: false,
  coursRattrapage: false,
  formationAvancee: false,
  formationIntermediaire: false,
});

const defaultRequest = (): TrainingRequest => ({
  id: Date.now().toString(),
  matricule: "",
  theme: "",
  objectifAssigne: defaultObjectif(),
  natures: [],
  resultatEscompte: "",
});

const OBJECTIF_LABELS: [keyof ObjectifAssigne, string][] = [
  ["sensibilisation",        "Sensibilisation"],
  ["formationInterne",       "Formation Interne"],
  ["controleDistance",       "Contrôle à Distance"],
  ["coursRattrapage",        "Cours de Rattrapage"],
  ["formationAvancee",       "Formation Avancée"],
  ["formationIntermediaire", "Formation Intermédiaire"],
];

// ─── Composant ────────────────────────────────────────────────────────────────

export function FormF001({ initialData, onSubmit, onCancel, readOnly = false }: FormF001Props) {
  const { token } = useAuth();
  const [formData, setFormData] = useState<FormF001Data>({
    stipt:                initialData?.stipt                || "",
    sce:                  initialData?.sce                  || "Formation",
    encadre:              initialData?.encadre              || "",
    departement:          initialData?.departement          || "",
    annee:                initialData?.annee                || "2026",
    trainingRequests:     initialData?.trainingRequests     || [defaultRequest()],
    avisChefHierarchique: initialData?.avisChefHierarchique || "",
    nomSignatureChef:     initialData?.nomSignatureChef     || "",
  });

  const [departements,   setDepartements]   = useState<Department[]>([]);
  const [employees,      setEmployees]      = useState<Employee[]>([]);
  const [natures,        setNatures]        = useState<Nature[]>([]);
  const [loadingDepts,   setLoadingDepts]   = useState(false);
  const [loadingEmps,    setLoadingEmps]    = useState(false);
  const [loadingNatures, setLoadingNatures] = useState(false);

  const [activeRequestId, setActiveRequestId] = useState<string | null>(
    () => initialData?.trainingRequests?.[0]?.id ?? null
  );
  const [mlOpen, setMlOpen] = useState(false);
  const [mlName, setMlName] = useState("");
  const [mlDepartment, setMlDepartment] = useState("");
  const [mlOccupation, setMlOccupation] = useState("");
  const [mlLoading, setMlLoading] = useState(false);
  const [mlError, setMlError] = useState<string | null>(null);
  const [mlResult, setMlResult] = useState<MlRecommendResponse | null>(null);

  useEffect(() => {
    if (!activeRequestId && formData.trainingRequests.length > 0) {
      setActiveRequestId(formData.trainingRequests[0].id);
    }
  }, [activeRequestId, formData.trainingRequests]);

  useEffect(() => {
    const fetchDepartements = async () => {
      setLoadingDepts(true);
      try {
        const res = await fetch(`${API}/employee/departments`);
        if (!res.ok) throw new Error("Erreur départements");
        setDepartements(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingDepts(false);
      }
    };

    const fetchNatures = async () => {
      setLoadingNatures(true);
      try {
        const res = await fetch(`${API}/caracteristiques_action/getAllN`);
        if (!res.ok) throw new Error("Erreur natures");
        setNatures(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingNatures(false);
      }
    };

    fetchDepartements();
    fetchNatures();
  }, []);

  // Fetch employees when department changes
  useEffect(() => {
    if (!formData.departement) {
      setEmployees([]);
      return;
    }

    const fetchEmployees = async () => {
      setLoadingEmps(true);
      try {
        const res = await fetch(`${API}/employee/get_employees/${formData.departement}`);
        if (!res.ok) throw new Error("Erreur employés");
        setEmployees(await res.json());
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingEmps(false);
      }
    };

    fetchEmployees();
  }, [formData.departement]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.(formData);
  };

  const updateField = (field: keyof FormF001Data, value: any) =>
    setFormData(prev => ({ ...prev, [field]: value }));

  const addTrainingRequest = () =>
    setFormData(prev => ({
      ...prev,
      trainingRequests: [...prev.trainingRequests, defaultRequest()],
    }));

  const removeTrainingRequest = (id: string) =>
    setFormData(prev => ({
      ...prev,
      trainingRequests: prev.trainingRequests.filter(r => r.id !== id),
    }));

  const updateTrainingRequest = (id: string, field: keyof TrainingRequest, value: any) =>
    setFormData(prev => ({
      ...prev,
      trainingRequests: prev.trainingRequests.map(r =>
        r.id === id ? { ...r, [field]: value } : r
      ),
    }));

  const updateObjectif = (
    requestId: string,
    key: keyof ObjectifAssigne,
    checked: boolean
  ) =>
    setFormData(prev => ({
      ...prev,
      trainingRequests: prev.trainingRequests.map(r =>
        r.id === requestId
          ? { ...r, objectifAssigne: { ...r.objectifAssigne, [key]: checked } }
          : r
      ),
    }));

  const toggleNature = (requestId: string, natureId: string, checked: boolean) =>
    setFormData(prev => ({
      ...prev,
      trainingRequests: prev.trainingRequests.map(r => {
        if (r.id !== requestId) return r;
        return {
          ...r,
          natures: checked
            ? [...r.natures, natureId]
            : r.natures.filter(n => n !== natureId),
        };
      }),
    }));

  const openMlDialog = () => {
    if (!activeRequestId) {
      alert("Sélectionnez d'abord un bloc Employé (cliquez sur la carte).");
      return;
    }
    setMlError(null);
    setMlResult(null);
    setMlDepartment(formData.departement || mlDepartment);
    setMlOpen(true);
  };

  const fetchMlRecommendations = async () => {
    if (!mlName.trim() || !mlDepartment) {
      setMlError("Nom et département sont obligatoires.");
      return;
    }
    if (!token) {
      setMlError("Session expirée — reconnectez-vous.");
      return;
    }
    setMlLoading(true);
    setMlError(null);
    setMlResult(null);
    try {
      const res = await fetch(`${API}/ml/recommend`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name_emp: mlName.trim(),
          id_department: mlDepartment,
          occupation: mlOccupation.trim() || null,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        const detail = (body as { detail?: string }).detail;
        throw new Error(detail ?? `Erreur ${res.status}`);
      }
      setMlResult(body as MlRecommendResponse);
    } catch (e) {
      setMlError(e instanceof Error ? e.message : "Impossible d'obtenir les recommandations");
    } finally {
      setMlLoading(false);
    }
  };

  const applyRecommendation = (rec: MlRecommendation) => {
    if (!activeRequestId || !mlResult) return;
    updateTrainingRequest(activeRequestId, "matricule", mlResult.id_emp);
    updateTrainingRequest(activeRequestId, "theme", rec.theme);
    setMlOpen(false);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <fieldset disabled={readOnly} className="space-y-6 border-0 p-0 m-0 min-w-0">
      <Card>
        <CardHeader className="border-b" style={{ backgroundColor: "#FFF9E6" }}>
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded flex items-center justify-center"
                style={{ backgroundColor: "#D71F28" }}
              >
                <FileText className="size-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl" style={{ color: "#D71F28" }}>
                  BESOINS EN FORMATION
                </CardTitle>
                <p className="text-sm text-gray-600 mt-1">REF: F001</p>
              </div>
            </div>
            {!readOnly && (
              <Button
                type="button"
                variant="outline"
                onClick={openMlDialog}
                className="border-amber-400 text-amber-900 hover:bg-amber-50"
              >
                <Brain className="size-4 mr-2" />
                Recommandations ML
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">

          {/* ── En-tête ──────────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <Label>STIPT</Label>
              <Input
                value={formData.stipt}
                onChange={e => updateField("stipt", e.target.value)}
                placeholder="Ex: STIPT-001"
              />
            </div>
            <div>
              <Label>SCE</Label>
              <Input
                value={formData.sce}
                onChange={e => updateField("sce", e.target.value)}
              />
            </div>
            <div>
              <Label>Encadré</Label>
              <Input
                value={formData.encadre}
                onChange={e => updateField("encadre", e.target.value)}
              />
            </div>
            <div>
              <Label>Département</Label>
              <select
                value={formData.departement}
                onChange={e => updateField("departement", e.target.value)}
                disabled={loadingDepts}
                className="w-full h-10 px-3 border border-gray-300 rounded-md"
              >
                <option value="">
                  {loadingDepts ? "Chargement..." : "Sélectionner un département"}
                </option>
                {departements.map(dept => (
                  <option key={dept.id_department} value={dept.id_department}>{dept.name_department}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label>Année</Label>
            <Input
              value={formData.annee}
              onChange={e => updateField("annee", e.target.value)}
              className="max-w-[200px]"
            />
          </div>

          {/* ── Suggestions par employé ───────────────────────────────────── */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Demandes de Formation</h3>
              {!readOnly && (
              <Button
                type="button"
                onClick={addTrainingRequest}
                size="sm"
                style={{ backgroundColor: "#D71F28" }}
                className="text-white"
              >
                <Plus className="size-4 mr-2" />
                Ajouter Employé
              </Button>
              )}
            </div>

            {formData.trainingRequests.map((request, index) => (
              <Card
                key={request.id}
                className={`border-2 cursor-pointer transition-shadow ${
                  activeRequestId === request.id
                    ? "ring-2 ring-amber-400 border-amber-300 shadow-md"
                    : "hover:border-gray-300"
                }`}
                onClick={() => setActiveRequestId(request.id)}
              >
                <CardContent className="p-4 space-y-4">

                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-gray-700">Employé {index + 1}</h4>
                    {!readOnly && formData.trainingRequests.length > 1 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeTrainingRequest(request.id);
                        }}
                        className="text-red-600 border-red-300 hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    )}
                  </div>

                  {/* Employé */}
                  <div>
                    <Label>Employé (Nom et Prénom - Matricule)</Label>
                    <select
                      value={request.matricule}
                      onChange={e =>
                        updateTrainingRequest(request.id, "matricule", e.target.value)
                      }
                      className="w-full h-10 px-3 border border-gray-300 rounded-md"
                      disabled={loadingEmps}
                    >
                      <option value="">
                        {loadingEmps ? "Chargement..." : "Sélectionner un employé"}
                      </option>
                      {employees.map(emp => (
                        <option key={emp.id_emp} value={emp.id_emp}>
                          {emp.name_emp} - {emp.id_emp}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Thème */}
                  <div>
                    <Label>Thème de Formation</Label>
                    <Input
                      value={request.theme}
                      onChange={e =>
                        updateTrainingRequest(request.id, "theme", e.target.value)
                      }
                      placeholder="Ex: Leadership et Management"
                    />
                  </div>

                  {/* Objectifs assignés — par suggestion */}
                  <div>
                    <Label className="text-sm font-medium mb-2 block">
                      Objectifs Assignés
                    </Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 border rounded-md p-3 bg-gray-50">
                      {OBJECTIF_LABELS.map(([key, label]) => (
                        <div key={key} className="flex items-center space-x-2">
                          <Checkbox
                            id={`${request.id}-obj-${key}`}
                            checked={request.objectifAssigne[key]}
                            onCheckedChange={checked =>
                              updateObjectif(request.id, key, checked as boolean)
                            }
                          />
                          <label
                            htmlFor={`${request.id}-obj-${key}`}
                            className="text-sm cursor-pointer"
                          >
                            {label}
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Nature — checkboxes dynamiques par suggestion */}
                  <div>
                    <Label className="text-sm font-medium mb-2 block">Nature</Label>
                    {loadingNatures ? (
                      <p className="text-sm text-gray-400">Chargement des natures...</p>
                    ) : natures.length === 0 ? (
                      <p className="text-sm text-gray-400">Aucune nature disponible.</p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 border rounded-md p-3 bg-gray-50">
                        {natures.map(nature => (
                          <div key={nature.id_nature} className="flex items-center space-x-2">
                            <Checkbox
                              id={`${request.id}-nature-${nature.id_nature}`}
                              checked={request.natures.includes(nature.id_nature)}
                              onCheckedChange={checked =>
                                toggleNature(request.id, nature.id_nature, checked as boolean)
                              }
                            />
                            <label
                              htmlFor={`${request.id}-nature-${nature.id_nature}`}
                              className="text-sm cursor-pointer"
                            >
                              {nature.name_nature}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Résultat escompté */}
                  <div>
                    <Label>Résultat Escompté</Label>
                    <Textarea
                      value={request.resultatEscompte}
                      onChange={e =>
                        updateTrainingRequest(request.id, "resultatEscompte", e.target.value)
                      }
                      placeholder="Décrivez le résultat attendu pour cet employé..."
                      rows={2}
                    />
                  </div>

                </CardContent>
              </Card>
            ))}
          </div>

          {/* ── Avis Chef Hiérarchique ────────────────────────────────────── */}
          <div className="space-y-4 border-t pt-6">
            <h3 className="font-semibold text-gray-900">Avis du Chef Hiérarchique</h3>
            <div>
              <Label>Avis</Label>
              <Textarea
                value={formData.avisChefHierarchique}
                onChange={e => updateField("avisChefHierarchique", e.target.value)}
                placeholder="Votre avis sur les besoins en formation..."
                rows={3}
              />
            </div>
            <div>
              <Label>Nom et Signature</Label>
              <Input
                value={formData.nomSignatureChef}
                onChange={e => updateField("nomSignatureChef", e.target.value)}
                placeholder="Votre nom complet"
              />
            </div>
          </div>

        </CardContent>
      </Card>
      </fieldset>

      <Dialog open={mlOpen} onOpenChange={setMlOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Recommandations ML</DialogTitle>
            <DialogDescription>
              Saisissez l&apos;identité de l&apos;employé. Le système retrouve son matricule puis
              propose des formations adaptées à son département et son poste.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-2">
            <div>
              <Label>Nom et prénom *</Label>
              <Input
                value={mlName}
                onChange={(e) => setMlName(e.target.value)}
                placeholder="Ex: Alice Participant"
              />
            </div>
            <div>
              <Label>Département *</Label>
              <select
                value={mlDepartment}
                onChange={(e) => setMlDepartment(e.target.value)}
                className="w-full h-10 px-3 border border-gray-300 rounded-md"
              >
                <option value="">Sélectionner un département</option>
                {departements.map((d) => (
                  <option key={d.id_department} value={d.id_department}>
                    {d.name_department}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Poste / emploi</Label>
              <Input
                value={mlOccupation}
                onChange={(e) => setMlOccupation(e.target.value)}
                placeholder="Ex: Employé"
              />
            </div>

            {mlError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md p-3">
                {mlError}
              </p>
            )}

            {mlResult && (
              <div className="space-y-2">
                <p className="text-sm text-gray-700">
                  <span className="font-medium">{mlResult.name_emp}</span> ({mlResult.id_emp}) —{" "}
                  {mlResult.name_department}
                </p>
                {mlResult.recommendations.length === 0 ? (
                  <p className="text-sm text-gray-500">Aucune recommandation disponible.</p>
                ) : (
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 border-b">
                        <tr>
                          <th className="text-left p-2">Thème</th>
                          <th className="text-left p-2">Classe</th>
                          <th className="text-right p-2">Score</th>
                          <th className="p-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {mlResult.recommendations.map((rec) => (
                          <tr key={rec.theme} className="border-b last:border-0">
                            <td className="p-2">{rec.theme}</td>
                            <td className="p-2 text-gray-600">{rec.classe ?? "—"}</td>
                            <td className="p-2 text-right">{rec.score_final.toFixed(1)}</td>
                            <td className="p-2 text-right">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => applyRecommendation(rec)}
                              >
                                Utiliser
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setMlOpen(false)}>
              Fermer
            </Button>
            <Button
              type="button"
              onClick={fetchMlRecommendations}
              disabled={mlLoading}
              style={{ backgroundColor: "#D71F28" }}
              className="text-white"
            >
              {mlLoading ? "Analyse…" : "Obtenir les recommandations"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!readOnly && onSubmit && (
        <div className="flex gap-3 justify-end">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              <X className="size-4 mr-2" />
              Annuler
            </Button>
          )}
          <Button type="submit" style={{ backgroundColor: "#D71F28" }} className="text-white">
            <Save className="size-4 mr-2" />
            Enregistrer
          </Button>
        </div>
      )}
    </form>
  );
}

