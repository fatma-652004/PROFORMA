import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { FormF001 } from "../forms/FormF001";
import type { FormF001Data } from "../forms/FormF001";
import { Button } from "../ui/button";
import { ArrowLeft, Lock, Printer } from "lucide-react";
import { API, useAuth } from "../../context/AuthContext";
import { mapApiToFormData, serializeObjectifs } from "../../utils/f001FormMap";

function mapToPayload(data: FormF001Data, currentUserId: string) {
  return {
    id_emp: currentUserId,
    director_signature: data.nomSignatureChef,
    superior_notice: data.avisChefHierarchique,
    training_suggestions: data.trainingRequests.map((req) => ({
      id_emp: req.matricule,
      theme: req.theme,
      objective: serializeObjectifs(req.objectifAssigne),
      expected_result: req.resultatEscompte,
      acceptance: null,
      nature_ids: req.natures,
    })),
  };
}

async function parseApiError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = (body as { detail?: unknown }).detail;
    if (typeof detail === "string") return detail;
  } catch {
    // ignore
  }
  return `Erreur ${response.status}`;
}

export function FormF001Page() {
  const navigate = useNavigate();
  const { reminderId } = useParams();
  const [searchParams] = useSearchParams();
  const isViewMode = searchParams.get("mode") === "view";
  const fromMesF001 = searchParams.get("from") === "mes-f001";
  const isNewForm = !reminderId || reminderId === "new";
  const formId = isNewForm ? null : reminderId;

  const { user, token, hasAccess } = useAuth();
  const [initialData, setInitialData] = useState<Partial<FormF001Data> | undefined>(undefined);
  const [loading, setLoading] = useState(!isNewForm);
  const canFill = hasAccess("f001");
  const canView = isViewMode && hasAccess("manage_forms");
  const canAccess = canFill || canView;

  const handleBack = () => {
    if (isViewMode) navigate("/gestion-formulaires");
    else if (fromMesF001) navigate("/mes-f001");
    else navigate("/rappels");
  };

  useEffect(() => {
    if (!canAccess || isNewForm) {
      if (isNewForm) setInitialData(undefined);
      setLoading(false);
      return;
    }
    const load = async () => {
      try {
        const response = await fetch(`${API}/f001/${encodeURIComponent(formId!)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (response.ok) {
          const data = await response.json();
          setInitialData(mapApiToFormData(data));
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [formId, token, canAccess, isNewForm]);

  const handleSubmit = async (data: FormF001Data) => {
    if (isViewMode || !user) return;

    const headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
    const payload = mapToPayload(data, user.id);

    try {
      if (formId) {
        const response = await fetch(`${API}/f001/${encodeURIComponent(formId)}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
        });
        if (!response.ok) {
          alert(await parseApiError(response));
          return;
        }
      } else {
        const response = await fetch(`${API}/f001/`, {
          method: "POST",
          headers,
          body: JSON.stringify({
            ...payload,
            treated: true,
          }),
        });
        if (!response.ok) {
          alert(await parseApiError(response));
          return;
        }
      }
      navigate("/mes-f001", { state: { refresh: Date.now() } });
    } catch (error) {
      console.error("Error submitting form:", error);
      alert("Erreur lors de la soumission du formulaire");
    }
  };

  if (!canAccess) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] text-center">
        <Lock className="size-16 text-gray-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès restreint</h2>
        <p className="text-gray-600 max-w-md mb-6">
          Le formulaire F001 est réservé au directeur et aux rôles de gestion.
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
        <Button variant="outline" onClick={() => window.print()} className="border-gray-300 hover:bg-gray-50">
          <Printer className="size-4 mr-2" />
          Imprimer
        </Button>
      </div>

      {loading ? (
        <p>Chargement du formulaire...</p>
      ) : (
        <FormF001
          initialData={initialData}
          onSubmit={isViewMode ? undefined : handleSubmit}
          onCancel={handleBack}
          readOnly={isViewMode}
        />
      )}
    </div>
  );
}

