import { AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { Background, Toast } from "./components/ui";
import { Home } from "./screens/Home";
import { Lobby } from "./screens/Lobby";
import { Solo } from "./screens/Solo";

function usePath(): [string, (p: string) => void] {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const navigate = useCallback((p: string) => {
    if (p !== location.pathname) history.pushState(null, "", p);
    setPath(p);
    window.scrollTo({ top: 0 });
  }, []);
  return [path, navigate];
}

export default function App() {
  const [path, navigate] = usePath();
  const [toast, setToast] = useState<string | null>(null);
  const notify = useCallback((m: string) => setToast(m), []);
  const clear = useCallback(() => setToast(null), []);

  const lobbyMatch = path.match(/^\/lobby\/([A-Za-z0-9]{5})$/);
  let screen;
  if (path === "/solo") screen = <Solo key="solo" navigate={navigate} notify={notify} />;
  else if (lobbyMatch) {
    const code = lobbyMatch[1].toUpperCase();
    screen = <Lobby key={`lobby-${code}`} code={code} navigate={navigate} notify={notify} />;
  } else screen = <Home key="home" navigate={navigate} notify={notify} />;

  return (
    <>
      <Background />
      <AnimatePresence mode="wait">{screen}</AnimatePresence>
      <Toast message={toast} onClose={clear} />
    </>
  );
}
