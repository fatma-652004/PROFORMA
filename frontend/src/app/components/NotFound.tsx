import { Link } from "react-router";
import { AlertCircle } from "lucide-react";
import { Button } from "./ui/button";

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
      <AlertCircle className="size-16 text-gray-400 mb-4" />
      <h1 className="text-4xl font-bold text-gray-900 mb-2">404</h1>
      <p className="text-xl text-gray-600 mb-6">Page non trouvée</p>
      <Link to="/">
        <Button style={{ backgroundColor: '#D71F28' }}>
          Retour à l'accueil
        </Button>
      </Link>
    </div>
  );
}
