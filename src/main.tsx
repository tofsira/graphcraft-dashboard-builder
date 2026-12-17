import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import "./index.css"
import App from "./App.tsx"
import { AppBoundary } from "./dash/boundary"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppBoundary><App /></AppBoundary>
  </StrictMode>
)
