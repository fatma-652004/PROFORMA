import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { FileText, Plus, Pencil, Trash2, Lock, Printer } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../ui/card";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { FormF001 } from "../forms/FormF001";
import type { FormF001Data } from "../forms/FormF001";
import { API, useAuth } from "../../context/AuthContext";
import { mapApiToFormData } from "../../utils/f001FormMap";

interface F001ListItem {
  id_f001: string;
  year: number | null;
  treated: boolean | null;
  director_signature: string | null;
  superior_notice: string | null;
  suggestions_count: number;
}

export function MyF001ListPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, hasAccess } = useAuth();
  const canAccess = hasAccess("f001");

  const [forms, setForms] = useState<F001ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [printData, setPrintData] = useState<Partial<FormF001Data> | null>(null);
  const [printingId, setPrintingId] = useState<string | null>(null);

  const loadForms = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API}/f001/mine`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const detail = (body as { detail?: string }).detail;
        if (res.status === 404 && (detail === "Not Found" || !detail)) {
          throw new Error(
            "Endpoint /f001/mine introuvable — redémarrez l'API backend (routes Mes F001)."
          );
        }
        throw new Error(
          typeof detail === "string" ? detail : `Erreur ${res.status}`
        );
      }
      setForms(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Impossible de charger les formulaires");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (canAccess && token) loadForms();
    else setLoading(false);
  }, [canAccess, token, loadForms, location.pathname, location.state]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && canAccess && token) {
        loadForms();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [canAccess, token, loadForms]);

  useEffect(() => {
    if (!printData) return;

    let cleared = false;
    const clearPrint = () => {
      if (cleared) return;
      cleared = true;
      setPrintData(null);
    };

    const timer = window.setTimeout(() => {
      requestAnimationFrame(() => window.print());
    }, 150);

    window.addEventListener("afterprint", clearPrint);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", clearPrint);
    };
  }, [printData]);

  const handlePrint = async (id_f001: string) => {
    if (!token || printingId) return;
    setPrintingId(id_f001);
    try {
      const res = await fetch(`${API}/f001/${encodeURIComponent(id_f001)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        const detail = (body as { detail?: string }).detail;
        throw new Error(
          typeof detail === "string" ? detail : `Erreur ${res.status}`
        );
      }
      setPrintData(mapApiToFormData(await res.json()));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Impossible d'imprimer ce formulaire");
    } finally {
      setPrintingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Supprimer ce formulaire F001 ? Cette action est irréversible.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`${API}/f001/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { detail?: string }).detail ?? "Suppression impossible");
      }
      await loadForms();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Erreur lors de la suppression");
    } finally {
      setDeletingId(null);
    }
  };

  if (!canAccess) {
    return (
      <Card className="shadow-lg">
        <CardContent className="py-16 text-center">
          <Lock className="mx-auto size-12 text-gray-400 mb-4" />
          <p className="text-gray-600">Vous n&apos;avez pas accès à cette fonctionnalité</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="space-y-6 print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
              <FileText className="size-8" style={{ color: "#D71F28" }} />
              Mes formulaires F001
            </h1>
            <p className="text-gray-600 mt-2">
              Besoins en formation — consulter, modifier ou supprimer vos soumissions
            </p>
          </div>
          <Button
            onClick={() => navigate("/forms/f001/new?from=mes-f001")}
            style={{ backgroundColor: "#D71F28" }}
            className="text-white"
          >
            <Plus className="size-4 mr-2" />
            Nouveau formulaire
          </Button>
        </div>

        {error && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="py-4 text-red-800 text-sm">{error}</CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Formulaires ({forms.length})</CardTitle>
            <CardDescription>REF: F001 — Besoins en formation</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-center text-gray-500 py-8">Chargement…</p>
            ) : forms.length === 0 ? (
              <p className="text-center text-gray-500 py-8">
                Aucun formulaire. Créez votre premier besoin en formation.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="text-left p-3 font-medium">Année</th>
                      <th className="text-left p-3 font-medium">Statut</th>
                      <th className="text-left p-3 font-medium">Employés</th>
                      <th className="text-left p-3 font-medium">Signature</th>
                      <th className="p-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {forms.map((form) => (
                      <tr key={form.id_f001} className="border-b hover:bg-gray-50">
                        <td className="p-3 font-mono">{form.year ?? "—"}</td>
                        <td className="p-3">
                          <Badge
                            variant="outline"
                            className={
                              form.treated
                                ? "border-green-300 text-green-800 bg-green-50"
                                : "border-amber-300 text-amber-800 bg-amber-50"
                            }
                          >
                            {form.treated ? "Soumis" : "Brouillon"}
                          </Badge>
                        </td>
                        <td className="p-3">{form.suggestions_count}</td>
                        <td className="p-3 text-gray-600 max-w-[200px] truncate">
                          {form.director_signature || "—"}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title="Imprimer"
                            disabled={printingId === form.id_f001}
                            onClick={() => handlePrint(form.id_f001)}
                          >
                            <Printer className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              navigate(
                                `/forms/f001/${encodeURIComponent(form.id_f001)}?from=mes-f001`
                              )
                            }
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700"
                            disabled={deletingId === form.id_f001}
                            onClick={() => handleDelete(form.id_f001)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {printData && (
        <div id="f001-print-root" className="hidden print:block">
          <FormF001 initialData={printData} readOnly />
        </div>
      )}
    </>
  );
}
