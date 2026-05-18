import { useNavigate, useParams, useSearchParams } from "react-router";
import { FormF008, type FormF008Data } from "../forms/FormF008";
import { Button } from "../ui/button";
import { ArrowLeft, Lock, Printer } from "lucide-react";
import { useState, useEffect } from "react";
import { API, useAuth } from "../../context/AuthContext";

async function parseApiError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          if (typeof item === "object" && item && "msg" in item) {
            return String((item as { msg: string }).msg);
          }
          return String(item);
        })
        .join("; ");
    }
  } catch {
    // ignore JSON parse errors
  }
  return `Erreur ${response.status}`;
}

function mapF008Eval(data: Record<string, unknown>): Partial<FormF008Data> {
  return {
    acquis_maitriseTaches_attribue: String(data.mastering_tasks ?? ""),
    acquis_nouvellesCompetences_attribue: String(data.skill_acquirement ?? ""),
    acquis_renforcement_attribue: String(data.acquired_old_skills_reinforcement ?? ""),
    transfert_degre_attribue: String(data.training_transfer ?? ""),
    transfert_taches_attribue: String(data.impact_tasks ?? ""),
    transfert_esprit_attribue: String(data.impact_spirit ?? ""),
    pertinence_competence_attribue: String(data.improvement_operational_skills ?? ""),
    pertinence_motivation_attribue: String(data.improvement_motivation ?? ""),
    pertinence_renforcement_attribue: String(data.relevance_old_skills_reinforcement ?? ""),
  };
}

export function FormF008Page() {
  const { token, hasAccess } = useAuth();
  const navigate = useNavigate();
  const { reminderId } = useParams();
  const [searchParams] = useSearchParams();
  const isViewMode = searchParams.get("mode") === "view";
  const canFillF008 = hasAccess("f008");
  const canView = isViewMode && hasAccess("manage_forms");
  const canAccess = canFillF008 || canView;
  const [initialData, setInitialData] = useState<Partial<FormF008Data> | null>(null);
  const [readOnly, setReadOnly] = useState(false);

  const handleBack = () => navigate(isViewMode ? "/gestion-formulaires" : "/rappels");

  const handleSubmit = async (data: FormF008Data) => {
    if (readOnly || !reminderId) return;

    const payload = {
      id_f008: reminderId,
      mastering_tasks: Number(data.acquis_maitriseTaches_attribue || 0),
      skill_acquirement: Number(data.acquis_nouvellesCompetences_attribue || 0),
      acquired_old_skills_reinforcement: Number(data.acquis_renforcement_attribue || 0),
      training_transfer: Number(data.transfert_degre_attribue || 0),
      impact_tasks: Number(data.transfert_taches_attribue || 0),
      impact_spirit: Number(data.transfert_esprit_attribue || 0),
      improvement_operational_skills: Number(data.pertinence_competence_attribue || 0),
      improvement_motivation: Number(data.pertinence_motivation_attribue || 0),
      relevance_old_skills_reinforcement: Number(data.pertinence_renforcement_attribue || 0),
    };

    try {
      const response = await fetch(`${API}/formulaires/f008/`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const detail = await parseApiError(response);
        alert(detail);
        return;
      }

      navigate("/rappels");
    } catch (error) {
      console.error("Error submitting form:", error);
      alert("Erreur lors de la soumission du formulaire");
    }
  };

  useEffect(() => {
    if (!canAccess) return;
    const loadData = async () => {
      if (!reminderId) return;
      try {
        const response = await fetch(
          `${API}/participation/getHeader/8/${encodeURIComponent(String(reminderId))}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!response.ok) return;

        const data = await response.json();
        let pageData: Partial<FormF008Data> = {
          participantName: data.nom_participant ?? "",
          matricule: data.matricule ?? "",
          direction: "",
          theme: data.action_theme ?? "",
          actionNumber: data.id_action ?? "",
          dateDebut: data.start_date ? String(data.start_date).slice(0, 10) : "",
          dateFin: data.end_date ? String(data.end_date).slice(0, 10) : "",
          nature: data.nature ?? "",
          lieu: "",
          organisme: data.organisme ?? "",
        };

        const f008Status = data.f008_status ?? 0;
        if (isViewMode || f008Status === 1) {
          setReadOnly(true);
          const evalRes = await fetch(
            `${API}/formulaires/f008/get_dataF008/${encodeURIComponent(reminderId)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (evalRes.ok) {
            pageData = { ...pageData, ...mapF008Eval(await evalRes.json()) };
          }
        } else {
          setReadOnly(false);
        }

        setInitialData(pageData);
      } catch (error) {
        console.error("Error loading form data:", error);
      }
    };
    loadData();
  }, [reminderId, canAccess, canFillF008, canView, isViewMode, token]);

  const handlePrint = () => window.print();

  if (!canAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <Lock className="size-16 text-gray-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès restreint</h2>
        <p className="text-gray-600 max-w-md mb-6">
          Le questionnaire F008 (mesure d&apos;impact) est à remplir par le supérieur
          hiérarchique, pas par le participant.
        </p>
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="size-4 mr-2" />
          Retour
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="size-4 mr-2" />
          Retour
        </Button>
        <Button variant="outline" onClick={handlePrint} className="border-gray-300 hover:bg-gray-50">
          <Printer className="size-4 mr-2" />
          Imprimer
        </Button>
      </div>

      {initialData ? (
        <FormF008
          initialData={initialData}
          onSubmit={readOnly ? undefined : handleSubmit}
          onCancel={handleBack}
          readOnly={readOnly}
        />
      ) : (
        <p>Chargement du formulaire...</p>
      )}
    </div>
  );
}
