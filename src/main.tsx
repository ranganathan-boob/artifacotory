import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Game2048 from "./Game2048";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Game2048 />
  </StrictMode>
);
