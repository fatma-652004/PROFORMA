/// <reference path="../../metabase-embed.d.ts" />
import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutDashboard, Lock } from "lucide-react";
import { API, useAuth } from "../context/AuthContext";

interface EmbedTokenResponse {
  token: string;
  instanceUrl: string;
  dashboardId: number;
  expiresIn: number;
}

type ErrorKind = "auth" | "api" | "generic";

const SCRIPT_ID = "metabase-embed-sdk";
const IFRAME_ONLY =
  import.meta.env.VITE_METABASE_IFRAME_ONLY === "true" ||
  import.meta.env.VITE_METABASE_IFRAME_ONLY === "1";

function normalizeInstanceUrl(url: string): string {
  return url.replace(/\/$/, "");
}

function embedJsUrl(instanceUrl: string): string {
  return `${normalizeInstanceUrl(instanceUrl)}/app/embed.js`;
}

function scriptLoadErrorMessage(instanceUrl: string): string {
  return `Metabase SDK introuvable à ${embedJsUrl(instanceUrl)}. Activez Guest embeds (Admin → Embedding) et vérifiez que cette URL renvoie du JavaScript (200).`;
}

function loadEmbedScript(instanceUrl: string): Promise<void> {
  const src = embedJsUrl(instanceUrl);

  return new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing?.getAttribute("data-src") === src) {
      resolve();
      return;
    }
    if (existing) {
      existing.remove();
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = src;
    script.defer = true;
    script.setAttribute("data-src", src);
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(scriptLoadErrorMessage(instanceUrl)));
    document.head.appendChild(script);
  });
}

function configureMetabase(instanceUrl: string) {
  const config = {
    theme: { preset: "light" as const },
    isGuest: true,
    instanceUrl: normalizeInstanceUrl(instanceUrl),
  };
  if (typeof window.defineMetabaseConfig === "function") {
    window.defineMetabaseConfig(config);
  } else {
    window.metabaseConfig = config;
  }
}

function iframeEmbedUrl(instanceUrl: string, token: string): string {
  return `${normalizeInstanceUrl(instanceUrl)}/embed/dashboard/${token}#bordered=true&titled=true`;
}

export function Dashboards() {
  const { hasAccess, token: authToken } = useAuth();

  const [embedToken, setEmbedToken] = useState<string | null>(null);
  const [instanceUrl, setInstanceUrl] = useState("http://localhost:3000");
  const [useIframe, setUseIframe] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<ErrorKind | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const applyToken = useCallback(
    async (showLoading: boolean) => {
      if (!authToken) {
        setError("Session expirée. Veuillez vous reconnecter.");
        setErrorKind("auth");
        setLoading(false);
        return;
      }

      if (showLoading) {
        setLoading(true);
      }

      let failedKind: ErrorKind = "generic";

      try {
        const res = await fetch(`${API}/metabase/embed-token`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const detail = (body as { detail?: string }).detail ?? `Erreur ${res.status}`;
          failedKind = "api";
          throw new Error(detail);
        }

        const data: EmbedTokenResponse = await res.json();
        const baseUrl = data.instanceUrl;
        setInstanceUrl(baseUrl);
        setEmbedToken(data.token);

        if (IFRAME_ONLY) {
          setUseIframe(true);
        } else {
          try {
            await loadEmbedScript(baseUrl);
            configureMetabase(baseUrl);
            setUseIframe(false);
          } catch (scriptErr) {
            console.warn("embed.js unavailable, using iframe fallback", scriptErr);
            setUseIframe(true);
          }
        }

        setError(null);
        setErrorKind(null);

        if (refreshTimerRef.current) {
          clearInterval(refreshTimerRef.current);
        }
        const refreshMs = Math.max((data.expiresIn - 60) * 1000, 60_000);
        refreshTimerRef.current = setInterval(() => {
          applyToken(false).catch(console.error);
        }, refreshMs);
      } catch (e) {
        console.error(e);
        setErrorKind(failedKind);
        setError(
          e instanceof Error ? e.message : "Impossible de charger le tableau de bord Metabase"
        );
        setEmbedToken(null);
        setUseIframe(false);
      } finally {
        if (showLoading) {
          setLoading(false);
        }
      }
    },
    [authToken]
  );

  useEffect(() => {
    if (!hasAccess("dashboards")) {
      return;
    }
    applyToken(true);
    return () => {
      if (refreshTimerRef.current) {
        clearInterval(refreshTimerRef.current);
      }
    };
  }, [applyToken, hasAccess]);

  if (!hasAccess("dashboards")) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <Lock className="size-16 text-gray-400 mb-4" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Accès Restreint</h2>
        <p className="text-gray-600 max-w-md">
          Les tableaux de bord sont accessibles uniquement à l&apos;équipe de gestion des
          formulaires et au chef RH.
        </p>
      </div>
    );
  }

  function renderMetabaseEmbed() {
    if (loading) {
      return (
        <div className="flex items-center justify-center min-h-[70vh] text-gray-600">
          Chargement du tableau de bord…
        </div>
      );
    }

    if (error) {
      return (
        <div className="rounded-lg border border-red-200 bg-red-50 p-6 text-red-800 min-h-[40vh]">
          <p className="font-medium">Tableau de bord indisponible</p>
          <p className="text-sm mt-2">{error}</p>
          {errorKind === "api" && (
            <p className="text-sm mt-2 text-red-700">
              Vérifiez que METABASE_SECRET_KEY est défini dans backend/.env (même secret que
              Metabase Admin → Embedding) et redémarrez l&apos;API.
            </p>
          )}
          {errorKind === "auth" && (
            <p className="text-sm mt-2 text-red-700">
              Reconnectez-vous avec un compte Responsable formation (rôle 3) ou RH (rôle 4).
            </p>
          )}
          {errorKind === "generic" && (
            <p className="text-sm mt-2 text-red-700">
              Vérifiez que Metabase tourne sur {instanceUrl}, que Guest embeds est activé, et que
              le tableau de bord est publié en mode Guest.
            </p>
          )}
        </div>
      );
    }

    if (!embedToken) {
      return null;
    }

    if (useIframe) {
      return (
        <div className="min-h-[70vh] w-full rounded-lg border border-gray-200 overflow-hidden bg-white">
          <iframe
            key={embedToken}
            title="Tableau de bord Metabase"
            src={iframeEmbedUrl(instanceUrl, embedToken)}
            className="w-full border-0"
            style={{ minHeight: "75vh", height: "calc(100vh - 220px)" }}
          />
        </div>
      );
    }

    return (
      <div className="min-h-[70vh] w-full rounded-lg border border-gray-200 overflow-hidden bg-white">
        <metabase-dashboard
          key={embedToken}
          token={embedToken}
          with-title="true"
          with-downloads="true"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <LayoutDashboard className="size-8" style={{ color: "#D71F28" }} />
          Tableaux de Bord RH
        </h1>
        <p className="text-gray-600 mt-2">Indicateurs de performance — données Metabase</p>
      </div>

      {renderMetabaseEmbed()}
    </div>
  );
}
