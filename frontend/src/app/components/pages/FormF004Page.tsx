import { useNavigate, useParams, useSearchParams } from "react-router";
import { FormF004, type FormF004Data } from "../forms/FormF004";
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
      return detail.map((item) => String(item)).join("; ");
    }
  } catch {
    // ignore
  }
  return `Erreur ${response.status}`;
}

function mapPartResponse(pr: Record<string, unknown>): Partial<FormF004Data> {
  return {
    contenuSeminaire: String(pr.content_eval ?? ""),
    evaluationAnimateur: String(pr.animator_eval ?? ""),
    supportsPedagogiques: String(pr.support_eval ?? ""),
    ambianceDeroulement: String(pr.atmosphere_eval ?? ""),
    documentation: String(pr.documentation_eval ?? ""),
    degreSatisfaction: String(pr.satisfaction_degree ?? ""),
    suggestions: String(pr.suggestion ?? ""),
    signatureParticipant: String(pr.signature ?? ""),
  };
}

function mapSupResponse(sr: Record<string, unknown>): Partial<FormF004Data> {
  const feedback = String(sr.sup_feedback ?? "");
  const parts = feedback.split("\n\n");
  return {
    avisChef1: parts[0] ?? "",
    avisChef2: parts[1] ?? "",
    nomSignatureChef1: String(sr.signature_sup ?? ""),
    nomSignatureChef2: "",
  };
}

function headerToPageData(data: Record<string, unknown>): Partial<FormF004Data> {
  return {
    participantName: String(data.nom_participant ?? ""),
    matricule: String(data.matricule ?? ""),
    direction: "",
    theme: String(data.action_theme ?? ""),
    actionNumber: String(data.id_action ?? ""),
    dateDebut: data.start_date ? String(data.start_date).slice(0, 10) : "",
    dateFin: data.end_date ? String(data.end_date).slice(0, 10) : "",
    nature: String(data.nature ?? ""),
    lieu: "",
    organisme: String(data.organisme ?? ""),
  };
}

export function FormF004Page() {
  const { token, user, hasAccess } = useAuth();
  const navigate = useNavigate();
  const { reminderId } = useParams();
  const [searchParams] = useSearchParams();
  const isViewMode = searchParams.get("mode") === "view";
  const [initialData, setInitialData] = useState<Partial<FormF004Data> | null>(null);
  const [userRole, setUserRole] = useState<"participant" | "superior" | "view" | null>(null);
  const [accessDenied, setAccessDenied] = useState<string | null>(null);
  const [readOnly, setReadOnly] = useState(false);

  const canFill = hasAccess("f004");
  const canView = isViewMode && hasAccess("manage_forms");

  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  const handleBack = () => navigate(isViewMode ? "/gestion-formulaires" : "/rappels");

  const handleSubmit = async (data: FormF004Data) => {
    if (readOnly || !reminderId || !userRole || userRole === "view") {
      return;
    }

    try {
      if (userRole === "participant") {
        const payload = {
          id_f004: reminderId,
          content_eval: Number(data.contenuSeminaire || 0),
          animator_eval: Number(data.evaluationAnimateur || 0),
          support_eval: Number(data.supportsPedagogiques || 0),
          atmosphere_eval: Number(data.ambianceDeroulement || 0),
          documentation_eval: Number(data.documentation || 0),
          satisfaction_degree: Number(data.degreSatisfaction || 0),
          suggestion: data.suggestions,
          signature: data.signatureParticipant,
        };
        const response = await fetch(
          `${API}/formulaires/f004/save_PartResp/${encodeURIComponent(reminderId)}`,
          { method: "PATCH", headers: authHeaders, body: JSON.stringify(payload) }
        );
        if (!response.ok) {
          alert(await parseApiError(response));
          return;
        }
      } else {
        const supFeedback = [data.avisChef1, data.avisChef2].filter(Boolean).join("\n\n");
        const payload = {
          id_f004: reminderId,
          sup_feedback: supFeedback,
          signature_sup: data.nomSignatureChef1 || data.nomSignatureChef2 || "",
        };
        const response = await fetch(
          `${API}/formulaires/f004/save_SupResp/${encodeURIComponent(reminderId)}`,
          { method: "PATCH", headers: authHeaders, body: JSON.stringify(payload) }
        );
        if (!response.ok) {
          alert(await parseApiError(response));
          return;
        }
      }

      navigate("/rappels");
    } catch (error) {
      console.error("Error submitting form:", error);
      alert("Erreur lors de la soumission du formulaire");
    }
  };

  useEffect(() => {
    const loadData = async () => {
      if (!reminderId || !user?.id) return;
      if (!canFill && !canView) {
        setAccessDenied("Accès non autorisé.");
        return;
      }

      try {
        const response = await fetch(
          `${API}/participation/getHeader/4/${encodeURIComponent(reminderId)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!response.ok) {
          setAccessDenied(await parseApiError(response));
          return;
        }
        const data = await response.json();
        const status1 = data.status1 ?? 0;
        const status2 = data.status2 ?? 0;
        let pageData = headerToPageData(data);

        if (isViewMode && status2 === 1) {
          setUserRole("view");
          setReadOnly(true);
          const [partRes, supRes] = await Promise.all([
            fetch(`${API}/formulaires/f004/getForm4_PartResp/${encodeURIComponent(reminderId)}`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch(`${API}/formulaires/f004/getForm4_SupResp/${encodeURIComponent(reminderId)}`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);
          if (partRes.ok) {
            pageData = { ...pageData, ...mapPartResponse(await partRes.json()) };
          }
          if (supRes.ok) {
            pageData = { ...pageData, ...mapSupResponse(await supRes.json()) };
          }
          setInitialData(pageData);
          return;
        }

        let role: "participant" | "superior" | null = null;
        if (status1 === 0 && user.id === data.matricule) {
          role = "participant";
        } else if (status1 === 1 && status2 === 0 && user.id === data.id_superior) {
          role = "superior";
        } else if (status1 === 1 && status2 === 0 && user.role !== "1") {
          role = "superior";
        } else if (status1 === 0 && user.role !== "1") {
          setAccessDenied("Cette étape doit être remplie par le participant.");
          return;
        } else {
          setAccessDenied("Vous n'êtes pas autorisé à remplir ce formulaire à cette étape.");
          return;
        }

        setUserRole(role);

        if (role === "participant") {
          const partRes = await fetch(
            `${API}/formulaires/f004/getForm4_PartResp/${encodeURIComponent(reminderId)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (partRes.ok) {
            pageData = { ...pageData, ...mapPartResponse(await partRes.json()) };
          }
        } else if (role === "superior") {
          const supRes = await fetch(
            `${API}/formulaires/f004/getForm4_SupResp/${encodeURIComponent(reminderId)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (supRes.ok) {
            pageData = { ...pageData, ...mapSupResponse(await supRes.json()) };
          }
          const partRes = await fetch(
            `${API}/formulaires/f004/getForm4_PartResp/${encodeURIComponent(reminderId)}`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (partRes.ok) {
            pageData = { ...pageData, ...mapPartResponse(await partRes.json()) };
          }
        }

        setInitialData(pageData);
      } catch (error) {
        console.error("Error loading form data:", error);
        setAccessDenied("Impossible de charger le formulaire.");
      }
    };
    loadData();
  }, [reminderId, token, user?.id, user?.role, canFill, canView, isViewMode]);

  const handlePrint = () => window.print();

  if (!canFill && !canView) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <Lock className="size-16 text-gray-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès restreint</h2>
        <p className="text-gray-600 max-w-md mb-6">Vous n&apos;avez pas accès à ce formulaire.</p>
        <Button variant="outline" onClick={handleBack}>
          <ArrowLeft className="size-4 mr-2" />
          Retour
        </Button>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <Lock className="size-16 text-gray-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès restreint</h2>
        <p className="text-gray-600 max-w-md mb-6">{accessDenied}</p>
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

      {initialData && userRole ? (
        <FormF004
          initialData={initialData}
          onSubmit={readOnly ? undefined : handleSubmit}
          onCancel={handleBack}
          userRole={userRole}
          readOnly={readOnly}
        />
      ) : (
        <p>Chargement du formulaire...</p>
      )}
    </div>
  );
}
