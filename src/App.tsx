import { useState } from "react";
import { DataIntegrityAuditor } from "@/components/DataIntegrityAuditor/DataIntegrityAuditor";
import { LandingPage } from "@/components/LandingPage/LandingPage";

export default function App() {
  const [initialFile, setInitialFile] = useState<File | null>(null);

  if (!initialFile) {
    return <LandingPage onFileSelected={setInitialFile} />;
  }

  return <DataIntegrityAuditor initialFile={initialFile} />;
}
