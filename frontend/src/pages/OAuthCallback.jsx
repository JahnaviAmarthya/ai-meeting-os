import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function OAuthCallback() {
  const [params] = useSearchParams();
  const { setTokensFromOAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const access_token = params.get("access_token");
    const refresh_token = params.get("refresh_token");

    if (!access_token || !refresh_token) {
      navigate("/login");
      return;
    }

    setTokensFromOAuth(access_token, refresh_token)
      .then(() => navigate("/dashboard"))
      .catch(() => navigate("/login"));
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex items-center gap-3 text-sm text-text-secondary">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        Signing you in...
      </div>
    </div>
  );
}
