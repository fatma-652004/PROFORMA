import { useState, useEffect } from "react";
import { User, Mail, Building, Phone, Hash, LogOut, Loader2, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { useAuth, getRoleLabel, API } from "../context/AuthContext";

interface EmployeeData {
  nom: string;
  prenom: string;
  matricule: string;
  departement: string;
  direction: string;
  email: string;
  telephone: string;
}

export function UserProfile() {
  const { user, logout, token } = useAuth();

  const [profileData, setProfileData] = useState<EmployeeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ── Fetch employee info by id ─────────────────────────── */
  useEffect(() => {
    if (!user?.id) return;

    const controller = new AbortController();

    const fetchEmployee = async () => {
      try {
        setLoading(true);
        setError(null);

        const res = await fetch(`${API}/employee/info/${user.id}`, {
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : undefined,
          },
        });

        if (!res.ok) throw new Error(`Erreur ${res.status}: ${res.statusText}`);

        const raw = (await res.json()) as {
          id_emp: string;
          name_emp?: string | null;
          role_emp?: string;
        };
        const nameParts = (raw.name_emp ?? "").trim().split(/\s+/).filter(Boolean);
        setProfileData({
          prenom: nameParts[0] ?? "—",
          nom: nameParts.length > 1 ? nameParts.slice(1).join(" ") : nameParts[0] ?? "—",
          matricule: raw.id_emp,
          email: user?.email ?? "—",
          telephone: "—",
          departement: "—",
          direction: "—",
        });
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // annulé au unmount
        setError((err as Error).message ?? "Une erreur est survenue");
      } finally {
        setLoading(false);
      }
    };

    fetchEmployee();
    return () => controller.abort(); // cleanup si le composant se démonte
  }, [user?.id, user?.email, token]);

  /* ── Loading ────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4 text-gray-500">
        <Loader2 className="size-10 animate-spin" style={{ color: "#D71F28" }} />
        <p className="text-base">Chargement du profil…</p>
      </div>
    );
  }

  /* ── Error ──────────────────────────────────────────────── */
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <div className="flex items-center gap-3 text-red-600 bg-red-50 border border-red-200 rounded-xl px-6 py-4">
          <AlertCircle className="size-6 shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Réessayer
        </Button>
      </div>
    );
  }

  const fields: {
    icon: React.ReactNode;
    label: string;
    value: string;
    highlight?: boolean;
    span?: boolean;
  }[] = [
    { icon: <User className="size-4 text-gray-500" />,     label: "Nom",         value: profileData?.nom ?? "—" },
    { icon: <User className="size-4 text-gray-500" />,     label: "Prénom",      value: profileData?.prenom ?? "—" },
    { icon: <Hash className="size-4 text-gray-500" />,     label: "Matricule",   value: profileData?.matricule ?? "—", highlight: true },
    { icon: <Mail className="size-4 text-gray-500" />,     label: "Email",       value: profileData?.email ?? user?.email ?? "—" },
    { icon: <Phone className="size-4 text-gray-500" />,    label: "Téléphone",   value: profileData?.telephone ?? "—" },
    { icon: <Building className="size-4 text-gray-500" />, label: "Département", value: profileData?.departement ?? "—" },
    { icon: <Building className="size-4 text-gray-500" />, label: "Direction",   value: profileData?.direction ?? "—", span: true },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Mon Profil</h1>
          <p className="mt-2 text-gray-600">Consultez vos informations personnelles</p>
        </div>

        {/* ── Bouton Logout ── */}
        <Button
          onClick={logout}
          variant="outline"
          className="flex items-center gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:border-red-400 transition-colors font-medium"
        >
          <LogOut className="size-4" />
          Se déconnecter
        </Button>
      </div>

      {/* Profile Card */}
      <Card className="shadow-lg">
        <CardHeader className="border-b pb-6" style={{ backgroundColor: "#FFF9E6" }}>
          <div className="flex items-center gap-4">
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center shadow-lg"
              style={{ backgroundColor: "#D71F28" }}
            >
              <User className="size-10 text-white" />
            </div>
            <div>
              <CardTitle className="text-2xl">
                {profileData?.prenom} {profileData?.nom}
              </CardTitle>
              <CardDescription className="text-base mt-2">
                {user && getRoleLabel(user.role)}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {fields.map(({ icon, label, value, highlight, span }) => (
              <div key={label} className={`space-y-2${span ? " md:col-span-2" : ""}`}>
                <Label className="flex items-center gap-2 text-sm font-medium">
                  {icon}
                  {label}
                </Label>
                {highlight ? (
                  <p
                    className="text-gray-900 font-medium text-base p-3 rounded-lg border-2"
                    style={{ borderColor: "#FFF200", backgroundColor: "#FFF9E6" }}
                  >
                    {value}
                  </p>
                ) : (
                  <p className="text-gray-900 font-medium text-base bg-gray-50 p-3 rounded-lg">
                    {value}
                  </p>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}